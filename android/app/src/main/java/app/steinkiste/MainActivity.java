package app.steinkiste;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.speech.RecognizerIntent;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import androidx.core.content.FileProvider;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.function.Consumer;
import org.json.JSONObject;

/** Zeigt die Web-App aus den Dateien der App. Kamera, Sprache und Speichern laufen über die Apps des Geräts. */
public class MainActivity extends Activity {
    private static final String HOST = "steinkiste.invalid", KI = "api.anthropic.com";
    private static final int DATEI = 1, SPRACHE = 2, SPEICHERN = 3, KAMERA = 4;
    private WebView web;
    private ValueCallback<Uri[]> wahl;
    private Uri aufnahme;
    private String text;
    private Consumer<Boolean> kameraAntwort;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        File alt = new File(getCacheDir(), "aufnahmen");
        File[] reste = alt.listFiles();
        if (reste != null && state == null) for (File f : reste) f.delete();
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(255, 207, 26));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        web.addJavascriptInterface(new Geraet(), "Geraet");
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                String host = r.getUrl().getHost(), path = r.getUrl().getPath();
                if (KI.equals(host)) return null;
                if (HOST.equals(host) && path != null && path.length() > 1) {
                    try {
                        return new WebResourceResponse(mime(path), "utf-8", getAssets().open(path.substring(1)));
                    } catch (IOException e) { /* unten als 404 beantwortet */ }
                }
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found",
                    Collections.<String, String>emptyMap(), new ByteArrayInputStream(new byte[0]));
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                if (HOST.equals(r.getUrl().getHost())) return false;
                if ("https".equals(r.getUrl().getScheme())) starte(new Intent(Intent.ACTION_VIEW, r.getUrl()), 0);
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (wahl != null) wahl.onReceiveValue(null);
                wahl = cb;
                aufnahme = null;
                String art = p.getAcceptTypes().length > 0 ? p.getAcceptTypes()[0] : "";
                if (p.isCaptureEnabled()) {
                    mitKamera(ja -> { if (wahl != null && !(ja && nimmAuf(art.startsWith("video")))) waehle(p); });
                    return true;
                }
                return waehle(p);
            }
            /** Datei aus der Galerie oder den Dateien wählen. */
            private boolean waehle(FileChooserParams p) {
                Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
                ArrayList<String> arten = new ArrayList<>();
                for (String a : p.getAcceptTypes()) if (a.contains("/")) arten.add(a.trim());
                boolean medien = !arten.isEmpty() && (arten.get(0).startsWith("image") || arten.get(0).startsWith("video"));
                if (medien) i.putExtra(Intent.EXTRA_MIME_TYPES, arten.toArray(new String[0]));
                i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
                if (starte(i, DATEI)) return true;
                wahl.onReceiveValue(null);
                wahl = null;
                return true;
            }
            /** Live-Kamera: nur für die eigene Seite und nur Bild, kein Ton. */
            @Override public void onPermissionRequest(PermissionRequest r) {
                boolean bild = r.getResources().length == 1 && PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r.getResources()[0]);
                if (!bild || !HOST.equals(r.getOrigin().getHost())) { r.deny(); return; }
                mitKamera(ja -> { if (ja) r.grant(new String[] { PermissionRequest.RESOURCE_VIDEO_CAPTURE }); else r.deny(); });
            }
        });
        // Ab Android 15 zeichnet die App unter die Leisten: Abstand selber halten
        FrameLayout rahmen = new FrameLayout(this);
        rahmen.setBackgroundColor(Color.rgb(255, 207, 26));
        rahmen.addView(web);
        if (Build.VERSION.SDK_INT >= 30) {
            rahmen.setOnApplyWindowInsetsListener((v, w) -> {
                Insets i = w.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                if (Build.VERSION.SDK_INT >= 35) v.setPadding(i.left, i.top, i.right, i.bottom);
                return w;
            });
        }
        setContentView(rahmen);
        web.loadUrl("https://" + HOST + "/index.html");
    }

    /** Fragt beim ersten Mal nach der Kamera und macht danach weiter. */
    private void mitKamera(Consumer<Boolean> dann) {
        if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) { dann.accept(true); return; }
        if (kameraAntwort != null) kameraAntwort.accept(false);
        kameraAntwort = dann;
        requestPermissions(new String[] { Manifest.permission.CAMERA }, KAMERA);
    }

    @Override public void onRequestPermissionsResult(int nr, String[] rechte, int[] antwort) {
        super.onRequestPermissionsResult(nr, rechte, antwort);
        if (nr != KAMERA || kameraAntwort == null) return;
        Consumer<Boolean> k = kameraAntwort;
        kameraAntwort = null;
        k.accept(antwort.length > 0 && antwort[0] == PackageManager.PERMISSION_GRANTED);
    }

    private boolean nimmAuf(boolean video) {
        File ordner = new File(getCacheDir(), "aufnahmen");
        ordner.mkdirs();
        aufnahme = FileProvider.getUriForFile(this, "app.steinkiste.dateien",
            new File(ordner, System.currentTimeMillis() + (video ? ".mp4" : ".jpg")));
        Intent i = new Intent(video ? MediaStore.ACTION_VIDEO_CAPTURE : MediaStore.ACTION_IMAGE_CAPTURE)
            .putExtra(MediaStore.EXTRA_OUTPUT, aufnahme)
            .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
        if (starte(i, DATEI)) return true;
        aufnahme = null;
        return false;
    }

    private boolean starte(Intent i, int nr) {
        try {
            if (nr == 0) startActivity(i); else startActivityForResult(i, nr);
            return true;
        } catch (ActivityNotFoundException | SecurityException e) { return false; }
    }

    private void js(String funktion, String wert) {
        web.evaluateJavascript("window." + funktion + "&&window." + funktion + "(" + JSONObject.quote(wert) + ")", null);
    }

    @Override protected void onActivityResult(int nr, int ergebnis, Intent d) {
        super.onActivityResult(nr, ergebnis, d);
        boolean gut = ergebnis == RESULT_OK;
        if (nr == DATEI && wahl != null) {
            Uri[] u = null;
            if (gut && aufnahme != null) u = new Uri[] { aufnahme };
            else if (gut && d != null && d.getClipData() != null) {
                u = new Uri[d.getClipData().getItemCount()];
                for (int k = 0; k < u.length; k++) u[k] = d.getClipData().getItemAt(k).getUri();
            } else if (gut && d != null && d.getData() != null) u = new Uri[] { d.getData() };
            wahl.onReceiveValue(u);
            wahl = null;
        } else if (nr == SPRACHE) {
            ArrayList<String> t = gut && d != null ? d.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS) : null;
            js("gehoert", t == null || t.isEmpty() ? "" : t.get(0));
        } else if (nr == SPEICHERN) {
            boolean ok = false;
            if (gut && d != null && d.getData() != null && text != null) {
                try (OutputStream o = getContentResolver().openOutputStream(d.getData(), "wt")) {
                    o.write(text.getBytes(StandardCharsets.UTF_8));
                    ok = true;
                } catch (IOException | RuntimeException e) { /* unten gemeldet */ }
            }
            text = null;
            if (gut) js("gespeichert", ok ? "ja" : "nein");
        }
    }

    /** Was die Web-App vom Gerät braucht. */
    private class Geraet {
        @JavascriptInterface public void hoere() {
            runOnUiThread(() -> {
                Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                    .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                    .putExtra(RecognizerIntent.EXTRA_LANGUAGE, "de-CH")
                    .putExtra(RecognizerIntent.EXTRA_PROMPT, "Was willst du bauen?");
                if (!starte(i, SPRACHE)) js("gehoert", "");
            });
        }
        @JavascriptInterface public void speichere(String name, String inhalt) {
            runOnUiThread(() -> {
                text = inhalt;
                Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType(name.endsWith(".csv") ? "text/csv" : "application/json").putExtra(Intent.EXTRA_TITLE, name);
                if (!starte(i, SPEICHERN)) js("gespeichert", "nein");
            });
        }
    }

    private static String mime(String p) {
        String e = p.substring(p.lastIndexOf('.') + 1);
        switch (e) {
            case "js": case "mjs": return "text/javascript";
            case "html": return "text/html";
            case "css": return "text/css";
            case "json": case "webmanifest": return "application/json";
            case "wasm": return "application/wasm";
            case "svg": return "image/svg+xml";
            case "png": return "image/png";
            case "jpg": return "image/jpeg";
            case "webp": return "image/webp";
            case "woff2": return "font/woff2";
            default: return "application/octet-stream";
        }
    }

    @Override public void onBackPressed() { if (web.canGoBack()) web.goBack(); else super.onBackPressed(); }
    @Override protected void onPause() { web.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }
    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }
}
