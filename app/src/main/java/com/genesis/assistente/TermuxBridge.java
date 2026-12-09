package com.genesis.assistente;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;

import org.json.JSONObject;

/**
 * Ponte com o Termux (sem servidor): o Gênesis manda um comando pelo intent RUN_COMMAND do Termux,
 * ele roda no celular e devolve a saída. Precisa de:
 *   - Termux instalado (F-Droid), com "allow-external-apps=true" em ~/.termux/termux.properties;
 *   - a permissão com.termux.permission.RUN_COMMAND concedida ao Gênesis (pedida na 1ª vez).
 * A saída volta por um BroadcastReceiver (PendingIntent) e é entregue à página em window.__termux(id, json).
 * Nada é simulado: se o Termux não estiver instalado/configurado, retorna erro claro.
 */
public class TermuxBridge {
    static final String TERMUX = "com.termux";
    static final String PERM = "com.termux.permission.RUN_COMMAND";
    static final String ACTION = "com.termux.RUN_COMMAND";
    static final String SERVICE = "com.termux.app.RunCommandService";
    static final String BIN = "/data/data/com.termux/files/usr/bin/";
    static final int REQ_PERM = 37;

    static boolean installed(Context ctx) {
        try { ctx.getPackageManager().getPackageInfo(TERMUX, 0); return true; }
        catch (PackageManager.NameNotFoundException e) { return false; }
    }

    static boolean hasPerm(Context ctx) {
        return ctx.checkSelfPermission(PERM) == PackageManager.PERMISSION_GRANTED;
    }

    static String info(Context ctx) {
        JSONObject o = new JSONObject();
        try { o.put("instalado", installed(ctx)); o.put("permissao", hasPerm(ctx)); } catch (Exception e) {}
        return o.toString();
    }

    private static void back(String id, boolean ok, String err, int code, String out, String errOut) {
        JSONObject o = new JSONObject();
        try {
            o.put("ok", ok); o.put("id", id);
            if (err != null) o.put("err", err);
            o.put("code", code); o.put("stdout", out == null ? "" : out); o.put("stderr", errOut == null ? "" : errOut);
        } catch (Exception e) {}
        MainActivity.runJs("window.__termux && window.__termux(" + JSONObject.quote(id) + "," + o.toString() + ")");
    }

    /**
     * Roda `command` no Termux como `bash -c "<command>"`. O comando já foi conferido e confirmado pela
     * página (voz); aqui ele é passado como argumento único do bash. Não roda nada por conta própria.
     */
    static void run(final Activity act, final String id, final String command) {
        if (!installed(act)) { back(id, false, "nao-instalado", -1, "", "Termux não está instalado (use a F-Droid)."); return; }
        if (!hasPerm(act)) {
            try { act.requestPermissions(new String[]{PERM}, REQ_PERM); } catch (Exception e) {}
            back(id, false, "sem-permissao", -1, "", "Falta a permissão do Termux. Conceda quando pedir e mande o comando de novo.");
            return;
        }
        final String uniq = "com.genesis.TERMUX_RESULT." + id;
        final Handler h = new Handler(Looper.getMainLooper());
        final BroadcastReceiver rec = new BroadcastReceiver() {
            boolean done = false;
            @Override public void onReceive(Context c, Intent intent) {
                if (done) return; done = true;
                try { act.unregisterReceiver(this); } catch (Exception e) {}
                Bundle result = intent.getBundleExtra("com.termux.service.result.RESULT_BUNDLE");
                if (result == null) { back(id, false, "sem-retorno", -1, "", "O Termux não devolveu a saída."); return; }
                int code = result.getInt("exitCode", result.getInt("errCode", -1));
                String out = result.getString("stdout", "");
                String er = result.getString("stderr", "");
                String errmsg = result.getString("errmsg", null);
                back(id, code == 0, errmsg, code, out, er);
            }
        };
        try {
            act.registerReceiver(rec, new IntentFilter(uniq), Build.VERSION.SDK_INT >= 33 ? Context.RECEIVER_EXPORTED : 0);
        } catch (Exception e) {
            try { act.registerReceiver(rec, new IntentFilter(uniq)); } catch (Exception e2) {}
        }
        PendingIntent pi = PendingIntent.getBroadcast(act, id.hashCode(), new Intent(uniq).setPackage(act.getPackageName()),
                PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0));

        Intent it = new Intent(ACTION);
        it.setClassName(TERMUX, SERVICE);
        it.putExtra("com.termux.RUN_COMMAND_PATH", BIN + "bash");
        it.putExtra("com.termux.RUN_COMMAND_ARGUMENTS", new String[]{"-c", command});
        it.putExtra("com.termux.RUN_COMMAND_BACKGROUND", true);
        it.putExtra("com.termux.RUN_COMMAND_SESSION_ACTION", "0");
        it.putExtra("com.termux.RUN_COMMAND_PENDING_INTENT", pi);
        try {
            if (Build.VERSION.SDK_INT >= 26) act.startForegroundService(it);
            else act.startService(it);
        } catch (Exception e) {
            try { act.unregisterReceiver(rec); } catch (Exception e2) {}
            back(id, false, "falha-ao-iniciar", -1, "", "Não consegui falar com o Termux: " + e.getMessage()
                    + ". Confira 'allow-external-apps=true' no termux.properties e reinicie o Termux.");
            return;
        }
        // tempo limite: não deixa a chamada pendurada
        h.postDelayed(() -> {
            try { act.unregisterReceiver(rec); } catch (Exception e) {}
            back(id, false, "tempo", -1, "", "O comando no Termux passou do tempo (120 s) ou o Termux não respondeu.");
        }, 120000);
    }
}
