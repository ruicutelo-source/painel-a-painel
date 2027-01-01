package pt.rui.painelapainel;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.HandlerThread;
import android.provider.MediaStore;
import android.util.Base64;
import android.util.Log;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.Map;
import java.util.TreeMap;
import org.json.JSONObject;

public class Principal extends Activity {
    private static final String CASA = "painel.local", PASTA = "Painel a Painel", LOG = "Painel";
    private static final int ESCOLHE = 7, COPIAS = 10;
    private WebView web;
    private Base base;
    private Handler fundo;               // cópias fora do fio do ecrã
    private volatile boolean porCopiar;
    private ValueCallback<Uri[]> espera;
    private final Runnable copia = this::copia;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        base = new Base(this);
        HandlerThread t = new HandlerThread("copias"); t.start(); fundo = new Handler(t.getLooper());
        abre();
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void abre() {
        web = new WebView(this);
        setContentView(web);
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false); s.setAllowContentAccess(false);
        s.setTextZoom(100);
        web.setOverScrollMode(WebView.OVER_SCROLL_NEVER);
        web.addJavascriptInterface(new Ponte(), "Nativo");
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return serve(r.getUrl()); }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !CASA.equals(r.getUrl().getHost()); }
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { // ficou sem memória: volta a abrir, com tudo guardado
                v.destroy(); abre(); return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (espera != null) espera.onReceiveValue(null);
                espera = cb;
                Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
                try { startActivityForResult(i, ESCOLHE); } catch (ActivityNotFoundException e) { espera = null; return false; }
                return true;
            }
        });
        web.loadUrl("https://" + CASA + "/index.html");
    }

    /** Os ficheiros da app vêm de dentro do APK. Qualquer outro endereço fica vazio. */
    private WebResourceResponse serve(Uri u) {
        String c = u.getPath() == null ? "" : u.getPath().replaceFirst("^/+", "");
        if (CASA.equals(u.getHost()) && !c.contains(".."))
            try { return new WebResourceResponse(tipo(c), c.endsWith(".png") ? null : "utf-8", getAssets().open("www/" + (c.isEmpty() ? "index.html" : c))); } catch (IOException ignored) { }
        WebResourceResponse r = new WebResourceResponse("text/plain", "utf-8", new ByteArrayInputStream(new byte[0]));
        r.setStatusCodeAndReasonPhrase(404, "Nao existe"); return r;
    }
    private static String tipo(String c) {
        if (c.endsWith(".js")) return "text/javascript";
        if (c.endsWith(".png")) return "image/png";
        if (c.endsWith(".webmanifest")) return "application/manifest+json";
        return "text/html";
    }

    @Override protected void onActivityResult(int pedido, int res, Intent i) {
        if (pedido != ESCOLHE || espera == null) return;
        espera.onReceiveValue(res == RESULT_OK && i != null && i.getData() != null ? new Uri[]{i.getData()} : null);
        espera = null;
    }

    @Override public void onBackPressed() {
        web.evaluateJavascript("!!(window.__app && __app.voltar())", r -> { if (!"true".equals(r)) moveTaskToBack(true); });
    }

    @Override protected void onPause() { super.onPause(); fundo.removeCallbacks(copia); fundo.post(copia); }

    @Override protected void onDestroy() {
        fundo.post(copia); fundo.getLooper().quitSafely();
        if (web != null) { setContentView(new android.view.View(this)); web.destroy(); }
        super.onDestroy();
    }

    /** O que a página pode pedir à aplicação. */
    private class Ponte {
        @JavascriptInterface public String le() { return base.quantos() == 0 ? null : base.tudo(false); }
        @JavascriptInterface public boolean guarda(String id, String nome, String dados) {
            try { base.guarda(id, nome, dados); } catch (RuntimeException e) { Log.e(LOG, "guardar", e); return false; }
            porCopiar = true; fundo.removeCallbacks(copia); fundo.postDelayed(copia, 20000); return true;
        }
        @JavascriptInterface public void apaga(String id) { base.apaga(id); porCopiar = true; }
        @JavascriptInterface public void fecha() { base.ajuste("atual", null); }
        @JavascriptInterface public void sai() { runOnUiThread(Principal.this::finishAndRemoveTask); }
        /** Devolve texto vazio se correu bem, ou o que falhou. */
        @JavascriptInterface public String ficheiro(String nome, String mime, String b64) {
            Uri u = null;
            try {
                u = escreve(MediaStore.Downloads.EXTERNAL_CONTENT_URI, null, "Download/" + PASTA, nome, tipoDoNome(nome), Base64.decode(b64, Base64.DEFAULT));
            } catch (Exception e) { Log.e(LOG, "ficheiro", e); return "Não consegui escrever na pasta Transferências."; }
            if ("application/pdf".equals(mime)) {
                final Intent i = new Intent(Intent.ACTION_VIEW).setDataAndType(u, mime).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                runOnUiThread(() -> { try { startActivity(i); } catch (ActivityNotFoundException ignored) { } });
            }
            return "";
        }
    }

    /** O tipo que o Android associa à terminação: assim os nomes repetidos ficam «nome (1).dxf». */
    private static String tipoDoNome(String nome) {
        String t = android.webkit.MimeTypeMap.getSingleton().getMimeTypeFromExtension(nome.substring(nome.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT));
        return t == null ? "application/octet-stream" : t;
    }

    private Uri escreve(Uri onde, Uri velho, String pasta, String nome, String mime, byte[] dados) throws IOException {
        ContentResolver r = getContentResolver();
        if (velho != null) try (OutputStream o = r.openOutputStream(velho, "wt")) { if (o != null) { o.write(dados); return velho; } } catch (Exception ignored) { } // apagado à mão: faz outro
        ContentValues v = new ContentValues();
        v.put(MediaStore.MediaColumns.DISPLAY_NAME, nome); v.put(MediaStore.MediaColumns.MIME_TYPE, mime); v.put(MediaStore.MediaColumns.RELATIVE_PATH, pasta);
        Uri u = r.insert(onde, v);
        if (u == null) throw new IOException("sem destino");
        try (OutputStream o = r.openOutputStream(u, "w")) { if (o == null) throw new IOException("sem escrita"); o.write(dados); }
        return u;
    }

    /** Uma cópia de tudo por dia em Documentos; ficam as últimas dez. */
    private void copia() {
        if (!porCopiar) return;
        porCopiar = false;
        try {
            String dia = new SimpleDateFormat("yyyy-MM-dd", Locale.ROOT).format(new Date()), l = base.ajuste("copias");
            JSONObject j = l == null ? new JSONObject() : new JSONObject(l);
            Uri velho = j.has(dia) ? Uri.parse(j.getString(dia)) : null;
            Uri u = escreve(MediaStore.Files.getContentUri("external"), velho, "Documents/" + PASTA, "Copia de tudo " + dia + ".json", "application/json", base.tudo(true).getBytes(StandardCharsets.UTF_8));
            TreeMap<String, String> m = new TreeMap<>();
            for (java.util.Iterator<String> k = j.keys(); k.hasNext(); ) { String c = k.next(); m.put(c, j.getString(c)); }
            m.put(dia, u.toString());
            while (m.size() > COPIAS) { Map.Entry<String, String> e = m.pollFirstEntry(); try { getContentResolver().delete(Uri.parse(e.getValue()), null, null); } catch (Exception ignored) { } }
            base.ajuste("copias", new JSONObject(m).toString());
        } catch (Exception e) { Log.e(LOG, "copia", e); porCopiar = true; }
    }
}
