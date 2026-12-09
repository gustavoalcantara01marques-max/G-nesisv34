package com.genesis.motor

import java.io.ByteArrayOutputStream
import java.io.IOException
import java.net.HttpURLConnection
import java.net.SocketTimeoutException
import java.net.URL
import java.net.UnknownHostException
import java.util.Base64

/** Erro da Cloudflare já em português. tipo: "rede", "token", "conta", "cota", "pedido", "servidor". */
class FluxException(msg: String, val kind: String, val transient: Boolean) : Exception(msg)

/**
 * Texto → imagem na Cloudflare Workers AI.
 *
 * FLUX.1 [schnell] — POST {base}/accounts/{conta}/ai/run/@cf/black-forest-labs/flux-1-schnell
 *   Authorization: Bearer {token} · Content-Type: application/json
 *   Corpo com os parâmetros DIRETO na raiz (nunca {model, input, options}):
 *   {"prompt": 1 a 2048 caracteres (obrigatório), "steps": até 8 (padrão 4), "seed": inteiro}
 *   Resposta: {"success":true,"result":{"image":"<base64>"}}
 *
 * FLUX.2 [klein] 4B — POST {base}/accounts/{conta}/ai/run/@cf/black-forest-labs/flux-2-klein-4b
 *   SEMPRE multipart/form-data (mesmo só com o prompt): prompt, seed, width/height (256 a 1920),
 *   input_image_0 (menor que 512×512). Os passos são fixos (4) e não vão no pedido.
 *
 * v33: conta e token limpos antes do pedido (o Account ID de 32 caracteres é achado mesmo colado com o link do painel;
 * “Bearer ” colado junto sai), prompt sem caracteres de controle nem emoji partido, registro detalhado do pedido e da
 * resposta (sem o token, com o ID da conta mascarado), imagem aceita em base64 no JSON ou direta (image/png), e, se a
 * Cloudflare recusar a FORMA do pedido (400 de validação), uma nova tentativa só com o mínimo documentado.
 * Erros temporários (429 de limite por minuto, 5xx, rede) tentam de novo sozinhos; token errado, conta errada e a
 * cota diária esgotada não (avisam o motivo). Kotlin puro: testado contra um servidor falso (FluxClientTest).
 */
class FluxClient(
    account: String,
    token: String,
    private val log: (String) -> Unit,
    private val retries: Int = 3,
    private val base: String = BASE,
    private val sleep: (Long) -> Unit = { Thread.sleep(it) },
    private val cancelled: () -> Boolean = { false },
    private val timeoutMs: Int = 90_000,
) {
    companion object {
        const val BASE = "https://api.cloudflare.com/client/v4"
        const val MODEL = "@cf/black-forest-labs/flux-1-schnell"
        /** v31: FLUX.2 [klein] 4B: aceita imagens de referência (as outras vistas do mesmo objeto). */
        const val KLEIN = "@cf/black-forest-labs/flux-2-klein-4b"
        const val MAX_PROMPT = 2048

        private val HEX32 = Regex("(?<![0-9a-fA-F])[0-9a-fA-F]{32}(?![0-9a-fA-F])")

        /** Acha o Account ID (32 hex) mesmo colado com o link (dash.cloudflare.com/<id>/…); sem ele, só aceita letras e números. */
        fun cleanAccount(a: String): String {
            val t = a.trim().trim('"', '\'', '`').trim()
            HEX32.find(t)?.let { return it.value.lowercase() }
            return if (t.matches(Regex("[A-Za-z0-9_-]{1,64}"))) t else ""
        }

        /** Tira “Bearer ”, aspas e espaços do token colado; caracteres fora do ASCII visível invalidam o token. */
        fun cleanToken(t: String): String {
            var x = t.trim().trim('"', '\'', '`').trim()
            if (x.startsWith("Bearer ", ignoreCase = true)) x = x.substring(7).trim()
            x = x.replace(Regex("\\s+"), "")
            return if (x.isNotEmpty() && x.all { it.code in 33..126 }) x else ""
        }

        /**
         * Prompt aceito pelo modelo: sem caracteres de controle, sem metades de emoji (surrogates soltos deixam o JSON
         * inválido), no máximo 2048 caracteres e nunca vazio.
         */
        fun cleanPrompt(p: String): String {
            val sb = StringBuilder()
            var i = 0
            while (i < p.length) {
                val c = p[i]
                when {
                    Character.isHighSurrogate(c) && i + 1 < p.length && Character.isLowSurrogate(p[i + 1]) -> { sb.append(c).append(p[i + 1]); i++ }
                    Character.isSurrogate(c) -> {}
                    c == '\n' || c == '\r' || c == '\t' -> sb.append(' ')
                    c.code < 32 || c.code == 127 -> {}
                    else -> sb.append(c)
                }
                i++
            }
            var out = sb.toString().replace(Regex(" {2,}"), " ").trim()
            if (out.length > MAX_PROMPT) {
                var cut = MAX_PROMPT
                if (Character.isHighSurrogate(out[cut - 1])) cut--
                out = out.substring(0, cut).trim()
            }
            return out.ifEmpty { "a single object on a plain white background" }
        }

        /** O 400 é de VALIDAÇÃO do pedido (campo errado ou faltando)? Então vale tentar só com o mínimo documentado. */
        fun isSchemaError(body: String): Boolean {
            val l = body.lowercase()
            if (l.contains("nsfw") || l.contains("no such model") || l.contains("\"code\":5007") || l.contains("\"code\":3030")) return false
            return listOf("required", "propert", "schema", "oneof", "must be", "must have", "invalid", "expected", "not allowed",
                "additional", "unexpected", "malformed", "\"code\":5006", "multipart").any { l.contains(it) }
        }

        /** Traduz a resposta de erro da Cloudflare (código HTTP + corpo JSON) para português, com o motivo. */
        fun explain(code: Int, body: String): FluxException {
            val msgs = ArrayList<String>()
            val codes = ArrayList<Int>()
            try {
                @Suppress("UNCHECKED_CAST")
                val j = MiniJson.parse(body) as? Map<String, Any?>
                (j?.get("errors") as? List<*>)?.forEach { e ->
                    (e as? Map<*, *>)?.let { m ->
                        (m["message"] as? String)?.let { msgs.add(it) }
                        (m["code"] as? Double)?.let { codes.add(it.toInt()) }
                    }
                }
            } catch (_: JsonError) {
            }
            val raw = (msgs.joinToString("; ").ifBlank { body.take(160) }).trim()
            val low = raw.lowercase()
            val why = if (raw.isNotBlank()) " (Cloudflare: $raw)" else ""
            return when {
                low.contains("neuron") || low.contains("daily") || low.contains("allocation") || low.contains("quota") || 3036 in codes ->
                    FluxException("a cota diária grátis da Cloudflare (Workers AI) acabou; ela volta à meia-noite UTC (21h em Brasília)$why", "cota", false)
                code == 401 || code == 403 || 10000 in codes || 9109 in codes || low.contains("authentication") || low.contains("unauthorized") ->
                    FluxException("token da Cloudflare recusado: confira se é um token de API com permissão “Workers AI” e se foi copiado inteiro$why", "token", false)
                code == 404 || 7003 in codes || low.contains("could not route") || low.contains("account") && low.contains("not") ->
                    FluxException("ID da conta da Cloudflare não encontrado: copie o “Account ID” do painel da Cloudflare$why", "conta", false)
                low.contains("nsfw") || 3030 in codes ->
                    FluxException("a Cloudflare bloqueou o texto da imagem pelo filtro de conteúdo (NSFW); mude a descrição$why", "pedido", false)
                code == 429 ->
                    FluxException("a Cloudflare pediu para esperar (muitas imagens em pouco tempo, 429)$why", "servidor", true)
                code >= 500 ->
                    FluxException("a Cloudflare está com problema agora (erro $code)$why", "servidor", true)
                code == 413 ->
                    FluxException("o pedido ficou grande demais para a Cloudflare (413: prompt ou imagem de referência grandes)$why", "pedido", false)
                code == 400 ->
                    FluxException("a Cloudflare recusou a forma do pedido da imagem (400: parâmetro inválido ou faltando)$why", "pedido", false)
                else -> FluxException("a Cloudflare respondeu com erro $code$why", "servidor", code >= 500)
            }
        }
    }

    /** ID da conta limpo (o Account ID tem 32 caracteres hexadecimais). */
    private val acct: String = cleanAccount(account)
    /** Token limpo: sem espaços, aspas ou “Bearer ” colado junto. Nunca vai para o registro. */
    private val tok: String = cleanToken(token)
    /** ID mascarado para o registro. */
    private val acctMask: String = if (acct.length > 8) acct.take(4) + "…" + acct.takeLast(4) else "…"

    init {
        if (account.isBlank() || token.isBlank())
            throw FluxException("falta configurar a Cloudflare: coloque o ID da conta e o token em Nuvem › Cloudflare (texto → imagem)", "token", false)
        if (acct.isEmpty())
            throw FluxException("o ID da conta da Cloudflare está em formato errado: copie o “Account ID” (32 letras e números) em Workers AI › Use REST API", "conta", false)
        if (tok.isEmpty())
            throw FluxException("o token da Cloudflare tem caracteres estranhos: copie de novo em Workers AI › Use REST API › Create a Workers AI API Token", "token", false)
        if (acct.length != 32) log("⚠ Cloudflare: o ID da conta não tem 32 caracteres (tem ${acct.length}); confira o “Account ID” se der erro")
    }

    /** Erro HTTP com o corpo, para decidir se vale a tentativa mínima. */
    private class Rejected(val ex: FluxException, val body: String) : Exception(ex.message)

    /** Gera a imagem e devolve os bytes (JPEG/PNG). steps: 4 a 8. */
    fun generate(prompt: String, steps: Int, seed: Long): ByteArray {
        val st = steps.coerceIn(4, 8)
        val p = cleanPrompt(prompt)
        val body = "{\"prompt\":" + MiniJson.quote(p) + ",\"steps\":" + st + ",\"seed\":" + (seed and 0x7fffffff) + "}"
        return retrying {
            try {
                once(body, "JSON: prompt ${p.length} caracteres, steps $st, seed")
            } catch (e: Rejected) {
                if (!isSchemaError(e.body)) throw e.ex
                /* a Cloudflare recusou a FORMA do pedido: tenta UMA vez só com o obrigatório (prompt) */
                log("Cloudflare: o FLUX.1 recusou a forma do pedido; tentando só com o prompt (o mínimo documentado)")
                try { once("{\"prompt\":" + MiniJson.quote(p) + "}", "JSON mínimo: só o prompt") } catch (e2: Rejected) { throw e2.ex }
            }
        }
    }

    /**
     * v31: outra vista do MESMO objeto, com o FLUX.2 [klein] usando a imagem da frente como referência
     * (multipart: prompt, seed, width, height e input_image_0 menor que 512 px).
     */
    fun generateRef(prompt: String, ref: ByteArray, seed: Long, size: Int = 1024): ByteArray {
        val p = cleanPrompt(prompt)
        val sz = (size.coerceIn(256, 1920) / 16) * 16
        return retrying {
            try {
                onceRef(p, ref, seed and 0x7fffffff, sz, full = true)
            } catch (e: Rejected) {
                if (!isSchemaError(e.body)) throw e.ex
                log("Cloudflare: o FLUX.2 klein recusou a forma do pedido; tentando só com prompt + imagem de referência")
                try { onceRef(p, ref, 0, 0, full = false) } catch (e2: Rejected) { throw e2.ex }
            }
        }
    }

    private fun retrying(call: () -> ByteArray): ByteArray {
        var attempt = 0
        while (true) {
            if (cancelled()) throw java.util.concurrent.CancellationException("cancelado")
            val err: FluxException = try {
                return call()
            } catch (e: Rejected) {
                e.ex
            } catch (e: FluxException) {
                e
            } catch (e: UnknownHostException) {
                FluxException("sem internet (não achei api.cloudflare.com)", "rede", true)
            } catch (e: SocketTimeoutException) {
                FluxException("a Cloudflare demorou demais para responder", "rede", true)
            } catch (e: IOException) {
                FluxException("falha de conexão com a Cloudflare: ${e.message ?: e.javaClass.simpleName}", "rede", true)
            }
            if (!err.transient || attempt >= retries) throw err
            attempt++
            val wait = 4000L * attempt
            log("Cloudflare: ${err.message}; tentando de novo em ${wait / 1000} s ($attempt de $retries)")
            sleep(wait)
        }
    }

    /** Teste do botão “Testar Cloudflare”: uma imagem pequena de 4 passos. Devolve o tamanho em bytes. */
    fun test(): Int = generate("a small red cube on a plain white background", 4, 1).size

    /** Teste do FLUX.2 klein (multipart com uma referência pequena gerada aqui). Devolve o tamanho em bytes. */
    fun testRef(ref: ByteArray): Int = generateRef("the same red cube seen from the side, plain white background", ref, 1, 512).size

    private fun onceRef(prompt: String, ref: ByteArray, seed: Long, size: Int, full: Boolean): ByteArray {
        val boundary = "----genesis" + System.nanoTime()
        val buf = ByteArrayOutputStream()
        fun field(name: String, value: String) {
            buf.write("--$boundary\r\nContent-Disposition: form-data; name=\"$name\"\r\n\r\n".toByteArray(Charsets.UTF_8))
            buf.write(value.toByteArray(Charsets.UTF_8))
            buf.write("\r\n".toByteArray())
        }
        field("prompt", prompt)
        if (full) {
            field("seed", seed.toString())
            field("width", size.toString())
            field("height", size.toString())
        }
        val type = sniff(ref)
        buf.write("--$boundary\r\nContent-Disposition: form-data; name=\"input_image_0\"; filename=\"frente.${type.substringAfter('/')}\"\r\nContent-Type: $type\r\n\r\n".toByteArray())
        buf.write(ref)
        buf.write("\r\n--$boundary--\r\n".toByteArray())
        val what = "multipart: prompt ${prompt.length} caracteres" + (if (full) ", seed, width/height $size" else "") + ", input_image_0 ${ref.size / 1024} KB ($type)"
        return post(KLEIN, "multipart/form-data; boundary=$boundary", buf.toByteArray(), what)
    }

    private fun once(body: String, what: String): ByteArray =
        post(MODEL, "application/json", body.toByteArray(Charsets.UTF_8), what)

    /** Tipo da imagem de referência pelos primeiros bytes (PNG ou JPEG). */
    private fun sniff(b: ByteArray): String =
        if (b.size > 3 && b[0] == 0xFF.toByte() && b[1] == 0xD8.toByte()) "image/jpeg" else "image/png"

    /**
     * Um POST para a Cloudflare, com registro detalhado: modelo, conta mascarada, tipo e tamanho do corpo, código HTTP,
     * cf-ray, tempo e os códigos/mensagens de erro da Cloudflare. O token nunca vai para o registro.
     */
    private fun post(model: String, type: String, body: ByteArray, what: String): ByteArray {
        log("Cloudflare → POST …/accounts/$acctMask/ai/run/$model · $type · ${body.size} bytes ($what)")
        val t0 = System.nanoTime()
        val c = URL("$base/accounts/$acct/ai/run/$model").openConnection() as HttpURLConnection
        try {
            c.requestMethod = "POST"
            c.connectTimeout = 20_000
            c.readTimeout = timeoutMs
            c.doOutput = true
            c.setFixedLengthStreamingMode(body.size)
            c.setRequestProperty("Authorization", "Bearer $tok")
            c.setRequestProperty("Content-Type", type)
            c.setRequestProperty("Accept", "application/json, image/*")
            c.setRequestProperty("User-Agent", "Genesis-Android")
            c.outputStream.use { it.write(body) }
            val code = c.responseCode
            val ctype = c.contentType ?: ""
            val ray = c.getHeaderField("cf-ray") ?: "-"
            val raw = (if (code in 200..299) c.inputStream else c.errorStream)?.use { it.readBytes() } ?: ByteArray(0)
            val ms = (System.nanoTime() - t0) / 1_000_000
            if (code !in 200..299) {
                val text = String(raw, Charsets.UTF_8)
                log("Cloudflare ← HTTP $code em $ms ms · cf-ray $ray · ${errSummary(text)}")
                throw Rejected(explain(code, text), text)
            }
            /* alguns modelos devolvem a imagem direto (image/png ou image/jpeg) em vez do JSON com base64 */
            if (ctype.startsWith("image/")) {
                log("Cloudflare ← HTTP $code em $ms ms · imagem direta $ctype, ${raw.size / 1024} KB")
                if (raw.size < 100) throw FluxException("a imagem da Cloudflare veio vazia", "servidor", true)
                return raw
            }
            val bytes = decode(String(raw, Charsets.UTF_8))
            log("Cloudflare ← HTTP $code em $ms ms · imagem ${bytes.size / 1024} KB (base64 no JSON)")
            return bytes
        } finally {
            c.disconnect()
        }
    }

    /** “erros: [5006] mensagem; [3030] mensagem” (ou o começo do corpo), sem o token e com a conta mascarada. */
    private fun errSummary(text: String): String {
        val parts = ArrayList<String>()
        try {
            @Suppress("UNCHECKED_CAST")
            val j = MiniJson.parse(text) as? Map<String, Any?>
            (j?.get("errors") as? List<*>)?.forEach { e ->
                (e as? Map<*, *>)?.let { m -> parts.add("[" + ((m["code"] as? Double)?.toInt()?.toString() ?: "?") + "] " + (m["message"] ?: "")) }
            }
        } catch (_: JsonError) {
        }
        val s = if (parts.isNotEmpty()) "erros: " + parts.joinToString("; ") else "corpo: " + text.take(300).replace('\n', ' ')
        return s.replace(tok, "(token)").replace(acct, acctMask)
    }

    /** Lê {"success":true,"result":{"image":"base64"}} (aceita também {"image":...} direto e “data:image/…;base64,”). */
    fun decode(text: String): ByteArray {
        @Suppress("UNCHECKED_CAST")
        val j = try { MiniJson.parse(text) as? Map<String, Any?> } catch (e: JsonError) { null }
            ?: throw FluxException("a Cloudflare respondeu algo que não é JSON: ${text.take(120)}", "servidor", true)
        if (j["success"] == false) throw explain(200, text)
        val r = (j["result"] as? Map<*, *>) ?: j
        val b64 = (r["image"] as? String)?.substringAfter("base64,")
            ?: throw FluxException("a Cloudflare respondeu sem a imagem", "servidor", true)
        val bytes = try { Base64.getMimeDecoder().decode(b64) } catch (e: IllegalArgumentException) {
            throw FluxException("a imagem da Cloudflare veio corrompida (base64 inválido)", "servidor", true)
        }
        if (bytes.size < 100) throw FluxException("a imagem da Cloudflare veio vazia", "servidor", true)
        return bytes
    }
}
