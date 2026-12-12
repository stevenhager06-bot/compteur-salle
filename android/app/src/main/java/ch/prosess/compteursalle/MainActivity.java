package ch.prosess.compteursalle;

import android.Manifest;
import android.app.Activity;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.core.content.FileProvider;
import androidx.webkit.WebViewAssetLoader;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/**
 * Enveloppe Android du compteur de salle.
 * Elle affiche la page www/ (copiée dans l'application) à l'adresse sûre
 * https://appassets.androidplatform.net/, ce qui permet la caméra sans internet.
 * Elle ajoute ce qu'une page seule ne sait pas faire : plein écran permanent,
 * écran toujours allumé, enregistrement et partage des rapports.
 */
public class MainActivity extends Activity {

    private static final String ADRESSE = "https://appassets.androidplatform.net/assets/www/index.html";
    private static final String DOMAINE = "appassets.androidplatform.net";
    private static final int DEMANDE_CAMERA = 1;

    private WebView vue;
    private PermissionRequest demandeEnAttente;
    private boolean pageChargee = false;

    @Override
    protected void onCreate(Bundle etat) {
        super.onCreate(etat);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) {
            WebView.setWebContentsDebuggingEnabled(true);
        }

        final WebViewAssetLoader chargeur = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        vue = new WebView(this);
        WebSettings reglages = vue.getSettings();
        reglages.setJavaScriptEnabled(true);
        reglages.setDomStorageEnabled(true);
        reglages.setMediaPlaybackRequiresUserGesture(false);
        reglages.setAllowFileAccess(false);
        reglages.setAllowContentAccess(false);

        vue.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest demande) {
                return chargeur.shouldInterceptRequest(demande.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest demande) {
                // On ne quitte jamais la page du compteur.
                return !DOMAINE.equals(demande.getUrl().getHost());
            }
        });

        vue.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(final PermissionRequest demande) {
                runOnUiThread(() -> repondreCamera(demande));
            }
        });

        vue.addJavascriptInterface(new Pont(), "CompteurAndroid");
        setContentView(vue);
        pleinEcran();

        if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
            chargerPage();
        } else {
            requestPermissions(new String[] { Manifest.permission.CAMERA }, DEMANDE_CAMERA);
        }
    }

    private void chargerPage() {
        if (pageChargee) return;
        pageChargee = true;
        vue.loadUrl(ADRESSE);
    }

    private void repondreCamera(PermissionRequest demande) {
        boolean notrePage = DOMAINE.equals(demande.getOrigin().getHost());
        boolean video = false;
        for (String r : demande.getResources()) {
            if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r)) video = true;
        }
        if (!notrePage || !video) {
            demande.deny();
            return;
        }
        if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
            demande.grant(new String[] { PermissionRequest.RESOURCE_VIDEO_CAPTURE });
        } else {
            demandeEnAttente = demande;
            requestPermissions(new String[] { Manifest.permission.CAMERA }, DEMANDE_CAMERA);
        }
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] permissions, int[] resultats) {
        super.onRequestPermissionsResult(code, permissions, resultats);
        if (code != DEMANDE_CAMERA) return;
        boolean accordee = resultats.length > 0 && resultats[0] == PackageManager.PERMISSION_GRANTED;
        if (demandeEnAttente != null) {
            if (accordee) demandeEnAttente.grant(new String[] { PermissionRequest.RESOURCE_VIDEO_CAPTURE });
            else demandeEnAttente.deny();
            demandeEnAttente = null;
        }
        chargerPage();
    }

    @SuppressWarnings("deprecation")
    private void pleinEcran() {
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                            | View.SYSTEM_UI_FLAG_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) pleinEcran();
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        // Le bouton retour ne ferme pas le compteur (écran public).
    }

    @Override
    protected void onResume() {
        super.onResume();
        vue.onResume();
    }

    @Override
    protected void onPause() {
        vue.onPause();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        vue.destroy();
        super.onDestroy();
    }

    /** Ce que la page peut demander à Android : window.CompteurAndroid.*. */
    private class Pont {

        private String nomPropre(String nom) {
            String propre = nom == null ? "" : nom.replaceAll("[^A-Za-z0-9._-]", "_");
            return propre.isEmpty() ? "rapport.csv" : propre;
        }

        @JavascriptInterface
        public String enregistrer(String nom, String texte) {
            String fichier = nomPropre(nom);
            byte[] contenu = texte.getBytes(StandardCharsets.UTF_8);
            try {
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentValues v = new ContentValues();
                    v.put(MediaStore.Downloads.DISPLAY_NAME, fichier);
                    v.put(MediaStore.Downloads.MIME_TYPE, "text/csv");
                    v.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Compteur de salle");
                    Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                    if (uri == null) return "Enregistrement impossible : dossier Téléchargements indisponible.";
                    try (OutputStream sortie = getContentResolver().openOutputStream(uri)) {
                        sortie.write(contenu);
                    }
                    return "Fichier enregistré dans Téléchargements › Compteur de salle : " + fichier;
                }
                File dossier = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
                File cible = new File(dossier, fichier);
                try (FileOutputStream sortie = new FileOutputStream(cible)) {
                    sortie.write(contenu);
                }
                return "Fichier enregistré : " + cible.getAbsolutePath() + " (utilisez plutôt « Envoyer »)";
            } catch (Exception e) {
                return "Enregistrement impossible : " + e.getMessage();
            }
        }

        @JavascriptInterface
        public void partager(String nom, String texte) {
            try {
                File dossier = new File(getCacheDir(), "exports");
                if (!dossier.exists() && !dossier.mkdirs()) return;
                File cible = new File(dossier, nomPropre(nom));
                try (FileOutputStream sortie = new FileOutputStream(cible)) {
                    sortie.write(texte.getBytes(StandardCharsets.UTF_8));
                }
                Uri uri = FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".fichiers", cible);
                Intent envoi = new Intent(Intent.ACTION_SEND);
                envoi.setType("text/csv");
                envoi.putExtra(Intent.EXTRA_STREAM, uri);
                envoi.putExtra(Intent.EXTRA_SUBJECT, "Compteur de salle — " + cible.getName());
                envoi.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                runOnUiThread(() -> startActivity(Intent.createChooser(envoi, "Envoyer le rapport")));
            } catch (Exception e) {
                // Rien à faire : la page affiche son propre message.
            }
        }
    }
}
