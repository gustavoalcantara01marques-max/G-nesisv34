package com.genesis.motor

import org.junit.After
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Before
import org.junit.Test
import java.io.BufferedInputStream
import java.io.ByteArrayOutputStream
import java.io.InputStream
import java.net.InetAddress
import java.net.ServerSocket
import java.net.Socket
import java.util.Base64
import java.util.concurrent.atomic.AtomicInteger

/** Cliente da Cloudflare contra um servidor falso local (nenhuma chamada sai do computador). */
class FluxClientTest {
    private lateinit var server: MiniServer
    private val hits = AtomicInteger()
    private var lastAuth = ""
    private var lastBody = ""
    private var lastPath = ""
    private var lastType = ""
    /** respostas na ordem: (código, corpo); a última se repete */
    private var replies: List<Pair<Int, String>> = emptyList()
    private val img = ByteArray(300) { (it * 7).toByte() }
    private val ok get() = 200 to "{\"result\":{\"image\":\"" + Base64.getEncoder().encodeToString(img) + "\"},\"success\":true,\"errors\":[],\"messages\":[]}"
    private val sleeps = ArrayList<Long>()

    @Before
    fun up() {
        server = MiniServer { path, headers, body ->
            val n = hits.getAndIncrement()
            lastAuth = headers["authorization"] ?: ""
            lastPath = path
            lastType = headers["content-type"] ?: ""
            lastBody = String(body, Charsets.UTF_8)
            replies[minOf(n, replies.size - 1)]
        }
    }

    @After
    fun down() = server.stop()

    private fun client(retries: Int = 3) = FluxClient("conta123", "tok-abc", { }, retries,
        "http://127.0.0.1:${server.port}/client/v4", { sleeps.add(it) })

    @Test
    fun sucesso() {
        replies = listOf(ok)
        val bytes = client().generate("a red mug, \"quoted\"", 6, 42)
        assertArrayEquals(img, bytes)
        assertEquals(1, hits.get())
        assertEquals("Bearer tok-abc", lastAuth)
        assertEquals("/client/v4/accounts/conta123/ai/run/@cf/black-forest-labs/flux-1-schnell", lastPath)
        @Suppress("UNCHECKED_CAST")
        val j = MiniJson.parse(lastBody) as Map<String, Any?>
        assertEquals("a red mug, \"quoted\"", j["prompt"])
        assertEquals(6.0, j["steps"])
        assertEquals(42.0, j["seed"])
    }

    @Test
    fun passosFicamEntre4e8() {
        replies = listOf(ok)
        client().generate("x", 20, 1)
        assertEquals(8.0, (MiniJson.parse(lastBody) as Map<*, *>)["steps"])
        client().generate("x", 1, 1)
        assertEquals(4.0, (MiniJson.parse(lastBody) as Map<*, *>)["steps"])
    }

    @Test
    fun tokenErradoNaoRepete() {
        replies = listOf(401 to "{\"success\":false,\"errors\":[{\"code\":10000,\"message\":\"Authentication error\"}]}")
        try {
            client().generate("x", 4, 1); fail("devia falhar")
        } catch (e: FluxException) {
            assertEquals("token", e.kind)
            assertFalse(e.transient)
            assertTrue(e.message!!.contains("token da Cloudflare recusado"))
        }
        assertEquals(1, hits.get())
        assertTrue(sleeps.isEmpty())
    }

    @Test
    fun cotaDiariaEsgotadaNaoRepete() {
        replies = listOf(429 to "{\"success\":false,\"errors\":[{\"code\":3036,\"message\":\"Account limited: you have used up your daily free allocation of 10,000 neurons\"}]}")
        try {
            client().generate("x", 4, 1); fail("devia falhar")
        } catch (e: FluxException) {
            assertEquals("cota", e.kind)
            assertTrue(e.message!!.contains("cota diária"))
        }
        assertEquals(1, hits.get())
    }

    @Test
    fun contaErrada() {
        replies = listOf(404 to "{\"success\":false,\"errors\":[{\"code\":7003,\"message\":\"Could not route to /accounts/x/ai/run\"}]}")
        try {
            client().generate("x", 4, 1); fail("devia falhar")
        } catch (e: FluxException) {
            assertEquals("conta", e.kind)
        }
    }

    @Test
    fun erro5xxTentaDeNovoEConsegue() {
        replies = listOf(503 to "Service Unavailable", 502 to "{\"success\":false,\"errors\":[{\"code\":1,\"message\":\"bad gateway\"}]}", ok)
        val bytes = client().generate("x", 4, 1)
        assertArrayEquals(img, bytes)
        assertEquals(3, hits.get())
        assertEquals(listOf(4000L, 8000L), sleeps)
    }

    @Test
    fun limitePorMinuto429TentaDeNovo() {
        replies = listOf(429 to "{\"success\":false,\"errors\":[{\"code\":3040,\"message\":\"Capacity temporarily exceeded\"}]}", ok)
        assertArrayEquals(img, client().generate("x", 4, 1))
        assertEquals(2, hits.get())
    }

    @Test
    fun erro5xxSempreDesisteNoLimite() {
        replies = listOf(500 to "{}")
        try {
            client(retries = 2).generate("x", 4, 1); fail("devia falhar")
        } catch (e: FluxException) {
            assertEquals("servidor", e.kind)
            assertTrue(e.transient)
        }
        assertEquals(3, hits.get())
    }

    @Test
    fun respostaSemImagem() {
        replies = listOf(200 to "{\"success\":true,\"result\":{}}")
        try {
            client(retries = 0).generate("x", 4, 1); fail("devia falhar")
        } catch (e: FluxException) {
            assertTrue(e.message!!.contains("sem a imagem"))
        }
    }

    @Test
    fun semConfiguracao() {
        try {
            FluxClient("", "", { }); fail("devia falhar")
        } catch (e: FluxException) {
            assertTrue(e.message!!.contains("falta configurar a Cloudflare"))
        }
    }

    @Test
    fun semInternet() {
        val c = FluxClient("a", "b", { }, 1, "http://host-que-nao-existe.invalid/v4", { sleeps.add(it) })
        try {
            c.generate("x", 4, 1); fail("devia falhar")
        } catch (e: FluxException) {
            assertEquals("rede", e.kind)
        }
        assertEquals(1, sleeps.size)
    }

    // ───────────── v31: FLUX.2 [klein] com a frente como referência (multipart) ─────────────

    @Test
    fun kleinEnviaAReferenciaEmMultipart() {
        replies = listOf(ok)
        val ref = "PNGFALSO".toByteArray()
        val bytes = client().generateRef("the same mug seen from the back", ref, 77)
        assertArrayEquals(img, bytes)
        assertEquals("/client/v4/accounts/conta123/ai/run/@cf/black-forest-labs/flux-2-klein-4b", lastPath)
        assertTrue(lastType, lastType.startsWith("multipart/form-data; boundary="))
        assertTrue(lastBody.contains("name=\"prompt\""))
        assertTrue(lastBody.contains("the same mug seen from the back"))
        assertTrue(lastBody.contains("name=\"seed\"\r\n\r\n77\r\n"))
        assertTrue(lastBody.contains("name=\"width\"\r\n\r\n1024\r\n"))
        assertTrue(lastBody.contains("name=\"input_image_0\"; filename=\"frente.png\""))
        assertTrue(lastBody.contains("PNGFALSO"))
        assertEquals("Bearer tok-abc", lastAuth)
    }

    @Test
    fun kleinRepeteNo503() {
        replies = listOf(503 to "{\"success\":false,\"errors\":[{\"code\":1,\"message\":\"busy\"}]}", ok)
        val bytes = client().generateRef("x", ByteArray(10), 1)
        assertArrayEquals(img, bytes)
        assertEquals(2, hits.get())
        assertEquals(listOf(4000L), sleeps)
    }

    @Test
    fun kleinModeloRecusadoNaoRepete() {
        replies = listOf(400 to "{\"success\":false,\"errors\":[{\"code\":5007,\"message\":\"No such model\"}]}")
        try {
            client().generateRef("x", ByteArray(10), 1)
            fail("devia dar erro")
        } catch (e: FluxException) {
            assertEquals("pedido", e.kind)
            assertFalse(e.transient)
            assertEquals(1, hits.get())
        }
    }
    // ───────────── v33: HTTP 400 — forma do pedido, credenciais coladas, registro e resposta ─────────────

    private val bodies = ArrayList<String>()
    private val logs = ArrayList<String>()
    private fun client33(account: String = "conta123", token: String = "tok-abc") = FluxClient(account, token, { logs.add(it) }, 2,
        "http://127.0.0.1:${server.port}/client/v4", { sleeps.add(it) })

    @Test
    fun corpoTemOsParametrosNaRaizSemEnvelope() {
        replies = listOf(ok)
        client33().generate("a red mug", 4, 9)
        @Suppress("UNCHECKED_CAST")
        val j = MiniJson.parse(lastBody) as Map<String, Any?>
        assertEquals(setOf("prompt", "steps", "seed"), j.keys)
        assertFalse(lastBody.contains("\"input\"") || lastBody.contains("\"model\"") || lastBody.contains("\"options\""))
        assertEquals("application/json", lastType)
    }

    @Test
    fun erro400DeValidacaoTentaSoComOPrompt() {
        val seen = ArrayList<String>()
        server.stop()
        server = MiniServer { path, h, body -> lastPath = path; val b = String(body, Charsets.UTF_8); seen.add(b)
            if (seen.size == 1) 400 to "{\"success\":false,\"errors\":[{\"code\":5006,\"message\":\"Error: must have required property 'prompt'\"}]}" else ok }
        val bytes = client33().generate("a red mug", 4, 9)
        assertArrayEquals(img, bytes)
        assertEquals(2, seen.size)
        assertEquals("{\"prompt\":\"a red mug\"}", seen[1])
        assertTrue(logs.joinToString("\n"), logs.any { it.contains("HTTP 400") && it.contains("[5006]") && it.contains("cf-ray 8abc123-GRU") })
        assertTrue(sleeps.isEmpty())
    }

    @Test
    fun filtroNsfwNaoRepeteEExplica() {
        replies = listOf(400 to "{\"success\":false,\"errors\":[{\"code\":3030,\"message\":\"Input prompt contains NSFW content.\"}]}")
        try { client33().generate("x", 4, 1); fail("devia falhar") } catch (e: FluxException) {
            assertEquals("pedido", e.kind)
            assertTrue(e.message!!.contains("filtro de conteúdo"))
        }
        assertEquals(1, hits.get())
    }

    @Test
    fun contaETokenColadosComSobrasSaoLimpos() {
        replies = listOf(ok)
        val id = "0123456789abcdef0123456789ABCDEF"
        client33(" https://dash.cloudflare.com/$id/ai/workers-ai ", "  Bearer  tok-xyz \n").generate("x", 4, 1)
        assertEquals("/client/v4/accounts/${id.lowercase()}/ai/run/@cf/black-forest-labs/flux-1-schnell", lastPath)
        assertEquals("Bearer tok-xyz", lastAuth)
        try { FluxClient("minha conta@email.com", "t", { }); fail("devia recusar") } catch (e: FluxException) { assertEquals("conta", e.kind) }
    }

    @Test
    fun registroNaoMostraOTokenEMascaraAConta() {
        val id = "0123456789abcdef0123456789abcdef"
        replies = listOf(401 to "{\"success\":false,\"errors\":[{\"code\":10000,\"message\":\"Authentication error for tok-segredo on $id\"}]}")
        try { client33(id, "tok-segredo").generate("x", 4, 1); fail("devia falhar") } catch (e: FluxException) { assertEquals("token", e.kind) }
        val all = logs.joinToString("\n")
        assertFalse(all, all.contains("tok-segredo"))
        assertFalse(all, all.contains(id))
        assertTrue(all, all.contains("0123…cdef"))
        assertTrue(all, all.contains("HTTP 401"))
    }

    @Test
    fun imagemDiretaSemJsonTambemServe() {
        replies = listOf(200 to "PNGRAW:" + Base64.getEncoder().encodeToString(img))
        assertArrayEquals(img, client33().generate("x", 4, 1))
    }

    @Test
    fun promptSemControleNemEmojiPartido() {
        assertEquals("caneca \uD83D\uDE00 azul", FluxClient.cleanPrompt("caneca\u0000 \uD83D\uDE00\n azul\uD83D"))
        assertEquals(2048, FluxClient.cleanPrompt("a".repeat(5000)).length)
        assertTrue(FluxClient.cleanPrompt("   ").isNotBlank())
    }

    @Test
    fun kleinComErroDeValidacaoTentaSemOsOpcionais() {
        val seen = ArrayList<String>()
        server.stop()
        server = MiniServer { _, h, body -> lastType = h["content-type"] ?: ""; seen.add(String(body, Charsets.ISO_8859_1))
            if (seen.size == 1) 400 to "{\"success\":false,\"errors\":[{\"code\":5006,\"message\":\"Error: invalid property width\"}]}" else ok }
        assertArrayEquals(img, client33().generateRef("same mug", "PNGFALSO".toByteArray(), 5, 1000))
        assertTrue(seen[0].contains("name=\"width\"\r\n\r\n992\r\n"))
        assertFalse(seen[1].contains("name=\"width\"") || seen[1].contains("name=\"seed\""))
        assertTrue(seen[1].contains("name=\"prompt\"") && seen[1].contains("name=\"input_image_0\""))
        assertTrue(lastType.startsWith("multipart/form-data; boundary="))
    }
}


/**
 * Servidor HTTP mínimo só para os testes (ServerSocket puro). O com.sun.net.httpserver não existe na compilação
 * dos testes do Android, por isso este substituto: lê a linha do pedido, os cabeçalhos e o corpo (tamanho fixo ou
 * em pedaços) e responde com o código e o corpo pedidos, fechando a conexão.
 */
class MiniServer(private val handler: (String, Map<String, String>, ByteArray) -> Pair<Int, String>) {
    private val ss = ServerSocket(0, 50, InetAddress.getByName("127.0.0.1"))
    val port: Int get() = ss.localPort
    @Volatile private var running = true
    private val thread = Thread {
        while (running) {
            val s = try { ss.accept() } catch (e: Exception) { break }
            try { serve(s) } catch (_: Exception) { } finally { try { s.close() } catch (_: Exception) { } }
        }
    }.apply { isDaemon = true; start() }

    private fun line(i: InputStream): String {
        val b = ByteArrayOutputStream()
        while (true) {
            val c = i.read()
            if (c < 0 || c == '\n'.code) break
            if (c != '\r'.code) b.write(c)
        }
        return String(b.toByteArray(), Charsets.ISO_8859_1)
    }

    private fun exact(i: InputStream, n: Int): ByteArray {
        val out = ByteArray(n); var off = 0
        while (off < n) { val r = i.read(out, off, n - off); if (r < 0) break; off += r }
        return if (off == n) out else out.copyOf(off)
    }

    private fun serve(s: Socket) {
        val i = BufferedInputStream(s.getInputStream())
        val req = line(i).split(" ")
        val path = req.getOrElse(1) { "/" }.substringBefore('?')
        val h = HashMap<String, String>()
        while (true) {
            val l = line(i)
            if (l.isEmpty()) break
            val k = l.indexOf(':')
            if (k > 0) h[l.substring(0, k).trim().lowercase()] = l.substring(k + 1).trim()
        }
        val body = when {
            h["transfer-encoding"]?.contains("chunked", true) == true -> {
                val b = ByteArrayOutputStream()
                while (true) {
                    val n = line(i).substringBefore(';').trim().toInt(16)
                    if (n == 0) { line(i); break }
                    b.write(exact(i, n)); line(i)
                }
                b.toByteArray()
            }
            else -> exact(i, h["content-length"]?.toIntOrNull() ?: 0)
        }
        val (code, text) = handler(path, h, body)
        /* "PNGRAW:<base64>" = responder a imagem direto (image/png), como alguns modelos fazem */
        val png = text.startsWith("PNGRAW:")
        val b = if (png) Base64.getDecoder().decode(text.substring(7)) else text.toByteArray(Charsets.UTF_8)
        val o = s.getOutputStream()
        o.write("HTTP/1.1 $code X\r\nContent-Type: ${if (png) "image/png" else "application/json"}\r\ncf-ray: 8abc123-GRU\r\nContent-Length: ${b.size}\r\nConnection: close\r\n\r\n".toByteArray(Charsets.ISO_8859_1))
        o.write(b); o.flush()
    }

    fun stop() { running = false; try { ss.close() } catch (_: Exception) { }; thread.join(1000) }
}
