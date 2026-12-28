package com.ingunsofttech.texteditor;

import android.app.Activity;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.graphics.Color;
import android.net.Uri;
import android.provider.DocumentsContract;
import android.provider.DocumentsContract.Document;
import android.provider.OpenableColumns;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResult;
import androidx.core.content.FileProvider;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** What the shared interface needs from Android. Files are reached through the system picker, so the
 *  app sees only what the person chose; a "path" is the document's content address. */
@CapacitorPlugin(name = "IngUn")
public class IngUnPlugin extends Plugin {
    private static final long MAX_DOWNLOAD = 200L * 1024 * 1024;
    private static final String RELEASES = "https://github.com/erkawit/ingun-text-editor/releases/";
    private final ExecutorService pool = Executors.newCachedThreadPool();
    private final List<JSObject> waiting = new ArrayList<>();
    private boolean listening = false;

    private interface Job {
        JSObject run() throws Exception;
    }

    /** Runs file and network work away from the interface and answers the call once. */
    private void work(PluginCall call, Job job) {
        pool.execute(() -> {
            try {
                JSObject r = job.run();
                if (r == null) call.resolve(); else call.resolve(r);
            } catch (Exception | OutOfMemoryError e) {
                call.reject(e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage());
            }
        });
    }

    private ContentResolver files() {
        return getContext().getContentResolver();
    }

    @Override
    public void load() {
        getActivity().getOnBackPressedDispatcher().addCallback(getActivity(), new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                notifyListeners("back", new JSObject());
            }
        });
        take(getActivity().getIntent());
    }

    // --- files other apps hand over ----------------------------------------------------
    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        take(intent);
    }

    private void take(Intent intent) {
        if (intent == null || (intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return;
        List<Uri> uris = new ArrayList<>();
        String action = intent.getAction();
        if (Intent.ACTION_VIEW.equals(action) || Intent.ACTION_EDIT.equals(action)) {
            if (intent.getData() != null) uris.add(intent.getData());
        } else if (Intent.ACTION_SEND.equals(action)) {
            ClipData clip = intent.getClipData();
            if (clip != null) for (int i = 0; i < clip.getItemCount(); i++) if (clip.getItemAt(i).getUri() != null) uris.add(clip.getItemAt(i).getUri());
        }
        JSArray out = new JSArray();
        for (Uri u : uris) {
            if (!"content".equals(u.getScheme()) || own(u)) continue;
            keep(u, intent.getFlags());
            JSObject e = entry(u, nameOf(u), false);
            if (listening) out.put(e); else waiting.add(e);
        }
        if (out.length() > 0) notifyListeners("open", new JSObject().put("files", out));
    }

    @PluginMethod
    public void pending(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            listening = true;
            JSArray out = new JSArray();
            for (JSObject e : waiting) out.put(e);
            waiting.clear();
            call.resolve(new JSObject().put("files", out));
        });
    }

    // --- pickers -------------------------------------------------------------------------
    private static final int GRANT = Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION;

    /** Asks to keep access after a restart. Some file providers refuse, which only costs reopening. */
    private void keep(Uri u, int flags) {
        for (int f : new int[] { GRANT, Intent.FLAG_GRANT_READ_URI_PERMISSION }) {
            if ((flags & f) != f) continue;
            try { files().takePersistableUriPermission(u, f); return; } catch (SecurityException ignored) { /* not offered */ }
        }
    }

    @PluginMethod
    public void pickFiles(PluginCall call) {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
        startActivityForResult(call, i, "picked");
    }

    @ActivityCallback
    private void picked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSArray out = new JSArray();
        Intent d = result.getData();
        if (result.getResultCode() == Activity.RESULT_OK && d != null) {
            List<Uri> uris = new ArrayList<>();
            if (d.getClipData() != null) for (int i = 0; i < d.getClipData().getItemCount(); i++) uris.add(d.getClipData().getItemAt(i).getUri());
            else if (d.getData() != null) uris.add(d.getData());
            for (Uri u : uris) { keep(u, d.getFlags()); out.put(entry(u, nameOf(u), false)); }
        }
        call.resolve(new JSObject().put("files", out));
    }

    @PluginMethod
    public void pickFolder(PluginCall call) {
        startActivityForResult(call, new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE).addFlags(GRANT | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION), "pickedFolder");
    }

    @ActivityCallback
    private void pickedFolder(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent d = result.getData();
        if (result.getResultCode() != Activity.RESULT_OK || d == null || d.getData() == null) { call.resolve(new JSObject().put("folder", JSObject.NULL)); return; }
        Uri tree = d.getData();
        keep(tree, d.getFlags());
        Uri doc = DocumentsContract.buildDocumentUriUsingTree(tree, DocumentsContract.getTreeDocumentId(tree));
        call.resolve(new JSObject().put("folder", entry(doc, nameOf(doc), true)));
    }

    @PluginMethod
    public void pickSave(PluginCall call) {
        // A general type keeps the picker from adding an extension of its own.
        Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/octet-stream").putExtra(Intent.EXTRA_TITLE, call.getString("name", "untitled.txt"));
        startActivityForResult(call, i, "pickedSave");
    }

    @ActivityCallback
    private void pickedSave(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent d = result.getData();
        Uri u = result.getResultCode() == Activity.RESULT_OK && d != null ? d.getData() : null;
        if (u != null) keep(u, d.getFlags());
        call.resolve(new JSObject().put("file", u == null ? JSObject.NULL : entry(u, nameOf(u), false)));
    }

    // --- files -----------------------------------------------------------------------------
    private static JSObject entry(Uri u, String name, boolean dir) {
        return new JSObject().put("name", name).put("path", u.toString()).put("dir", dir);
    }

    private String nameOf(Uri u) {
        try (Cursor c = files().query(u, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)) {
            if (c != null && c.moveToFirst() && c.getString(0) != null) return c.getString(0);
        } catch (Exception ignored) { /* fall back to the address */ }
        String last = u.getLastPathSegment();
        return last == null ? "file" : last.substring(last.lastIndexOf('/') + 1);
    }

    private static boolean own(Uri u) {
        return u.getAuthority() != null && u.getAuthority().startsWith("com.ingunsofttech.");
    }

    private static Uri uri(PluginCall call, String key) throws IOException {
        Uri u = Uri.parse(call.getString(key, ""));
        // Only documents: the web side must not reach the app's private files this way.
        if (!"content".equals(u.getScheme()) || own(u)) throw new IOException("Bad address");
        return u;
    }

    private interface Count { void at(long bytes); }

    private static byte[] all(InputStream in, long max) throws IOException {
        return all(in, max, null);
    }

    private static byte[] all(InputStream in, long max, Count count) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] b = new byte[65536];
        for (int n; (n = in.read(b)) > 0; ) {
            if (out.size() + (long) n > max) throw new IOException("Too large");
            out.write(b, 0, n);
            if (count != null) count.at(out.size());
        }
        return out.toByteArray();
    }

    private static String b64(byte[] b) {
        return Base64.encodeToString(b, Base64.NO_WRAP);
    }

    @PluginMethod
    public void read(PluginCall call) {
        work(call, () -> {
            try (InputStream in = files().openInputStream(uri(call, "path"))) {
                if (in == null) throw new FileNotFoundException("Not found");
                return new JSObject().put("data", b64(all(in, 100L * 1024 * 1024)));
            }
        });
    }

    @PluginMethod
    public void write(PluginCall call) {
        work(call, () -> {
            byte[] data = Base64.decode(call.getString("data", ""), Base64.DEFAULT);
            // "wt" empties the file first; without it a shorter text would keep the old ending.
            try (OutputStream out = files().openOutputStream(uri(call, "path"), "wt")) {
                if (out == null) throw new FileNotFoundException("Not found");
                out.write(data);
            }
            return null;
        });
    }

    @PluginMethod
    public void stat(PluginCall call) {
        work(call, () -> {
            Uri u = uri(call, "path");
            JSObject none = new JSObject().put("stat", JSObject.NULL);
            try (Cursor c = files().query(u, null, null, null, null)) {
                if (c == null || !c.moveToFirst()) return none;
                int size = c.getColumnIndex(OpenableColumns.SIZE), time = c.getColumnIndex(Document.COLUMN_LAST_MODIFIED), type = c.getColumnIndex(Document.COLUMN_MIME_TYPE);
                JSObject s = new JSObject().put("size", size < 0 || c.isNull(size) ? 0 : c.getLong(size)).put("mtime", time < 0 || c.isNull(time) ? 0 : c.getLong(time)).put("dir", type >= 0 && Document.MIME_TYPE_DIR.equals(c.getString(type)));
                return new JSObject().put("stat", s);
            } catch (SecurityException | IllegalArgumentException e) {
                // Deleted, or access was taken back.
                return none;
            }
        });
    }

    @PluginMethod
    public void list(PluginCall call) {
        work(call, () -> {
            Uri dir = uri(call, "path");
            JSArray out = new JSArray();
            Uri kids = DocumentsContract.buildChildDocumentsUriUsingTree(dir, DocumentsContract.getDocumentId(dir));
            try (Cursor c = files().query(kids, new String[] { Document.COLUMN_DOCUMENT_ID, Document.COLUMN_DISPLAY_NAME, Document.COLUMN_MIME_TYPE }, null, null, null)) {
                while (c != null && c.moveToNext()) out.put(entry(DocumentsContract.buildDocumentUriUsingTree(dir, c.getString(0)), c.getString(1), Document.MIME_TYPE_DIR.equals(c.getString(2))));
            }
            return new JSObject().put("entries", out);
        });
    }

    @PluginMethod
    public void create(PluginCall call) {
        work(call, () -> {
            String type = Boolean.TRUE.equals(call.getBoolean("isDir")) ? Document.MIME_TYPE_DIR : "application/octet-stream";
            Uri u = DocumentsContract.createDocument(files(), uri(call, "dir"), type, call.getString("name", ""));
            if (u == null) throw new IOException("Could not create it here");
            return new JSObject().put("path", u.toString());
        });
    }

    @PluginMethod
    public void rename(PluginCall call) {
        work(call, () -> {
            Uri u = uri(call, "path"), to = DocumentsContract.renameDocument(files(), u, call.getString("name", ""));
            return new JSObject().put("path", (to == null ? u : to).toString());
        });
    }

    @PluginMethod
    public void remove(PluginCall call) {
        work(call, () -> {
            if (!DocumentsContract.deleteDocument(files(), uri(call, "path"))) throw new IOException("Could not delete it");
            return null;
        });
    }

    // --- network ---------------------------------------------------------------------------
    private static HttpURLConnection connect(String address) throws IOException {
        return connect(address, false);
    }

    /** With sized, the answer comes uncompressed, so that its length is known from the start. */
    private static HttpURLConnection connect(String address, boolean sized) throws IOException {
        for (int hop = 0; hop < 6; hop++) {
            URL url = new URL(address);
            if (!"https".equals(url.getProtocol())) throw new IOException("Only https addresses can be fetched");
            HttpURLConnection c = (HttpURLConnection) url.openConnection();
            c.setInstanceFollowRedirects(false);
            c.setConnectTimeout(20000);
            c.setReadTimeout(30000);
            c.setRequestProperty("User-Agent", "Mozilla/5.0 TextEditor");
            if (sized) c.setRequestProperty("Accept-Encoding", "identity");
            int code = c.getResponseCode();
            if (code < 300 || code > 399 || c.getHeaderField("Location") == null) return c;
            address = new URL(url, c.getHeaderField("Location")).toString();
            c.disconnect();
        }
        throw new IOException("Too many redirects");
    }

    @PluginMethod
    public void fetch(PluginCall call) {
        work(call, () -> {
            int id = call.getInt("id", 0);
            HttpURLConnection c = connect(call.getString("url", ""), id != 0);
            try (InputStream in = c.getResponseCode() >= 400 ? c.getErrorStream() : c.getInputStream()) {
                // Unknown (-1) becomes 0.
                long total = Math.max(0, c.getContentLengthLong());
                long[] told = { 0 };
                Count count = id == 0 ? null : (got) -> {
                    long now = System.currentTimeMillis();
                    if (now - told[0] < 80 && got != total) return;
                    told[0] = now;
                    notifyListeners("fetchProgress", new JSObject().put("id", id).put("got", got).put("total", total));
                };
                return new JSObject().put("status", c.getResponseCode()).put("data", in == null ? "" : b64(all(in, 100L * 1024 * 1024, count)));
            } finally { c.disconnect(); }
        });
    }

    @PluginMethod
    public void openExternal(PluginCall call) {
        Uri u = Uri.parse(call.getString("url", ""));
        if ("https".equals(u.getScheme()) || "http".equals(u.getScheme()) || "mailto".equals(u.getScheme())) {
            try { getActivity().startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) { call.reject("Nothing on this device can open it"); return; }
        }
        call.resolve();
    }

    // --- secrets, encrypted with a key that never leaves the device's key store ---------------
    private SharedPreferences store() {
        return getContext().getSharedPreferences("secrets", Context.MODE_PRIVATE);
    }

    private static SecretKey key() throws Exception {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        if (ks.getKey("ingun", null) instanceof SecretKey k) return k;
        KeyGenerator g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        g.init(new KeyGenParameterSpec.Builder("ingun", KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
        return g.generateKey();
    }

    @PluginMethod
    public void secretGet(PluginCall call) {
        work(call, () -> {
            String v = store().getString(call.getString("key", ""), null);
            JSObject none = new JSObject().put("value", JSObject.NULL);
            if (v == null) return none;
            try {
                String[] p = v.split(":");
                Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
                c.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, Base64.decode(p[0], Base64.NO_WRAP)));
                return new JSObject().put("value", new String(c.doFinal(Base64.decode(p[1], Base64.NO_WRAP)), StandardCharsets.UTF_8));
            } catch (Exception e) { return none; }
        });
    }

    @PluginMethod
    public void secretSet(PluginCall call) {
        work(call, () -> {
            String k = call.getString("key", ""), v = call.getString("value");
            if (v == null) { store().edit().remove(k).apply(); return null; }
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.ENCRYPT_MODE, key());
            store().edit().putString(k, b64(c.getIV()) + ":" + b64(c.doFinal(v.getBytes(StandardCharsets.UTF_8)))).apply();
            return null;
        });
    }

    // --- plugins the person installed ------------------------------------------------------------
    private File ext(String id, String rel) throws IOException {
        File root = new File(getContext().getFilesDir(), "extensions").getCanonicalFile();
        File base = new File(root, id).getCanonicalFile(), f = rel == null ? base : new File(base, rel).getCanonicalFile();
        if (!root.equals(base.getParentFile()) || !(f.equals(base) || f.getPath().startsWith(base.getPath() + File.separator))) throw new IOException("Bad path");
        return f;
    }

    private static void wipe(File f) {
        File[] kids = f.listFiles();
        if (kids != null) for (File k : kids) wipe(k);
        f.delete();
    }

    @PluginMethod
    public void extWrite(PluginCall call) {
        work(call, () -> {
            File f = ext(call.getString("id", ""), call.getString("rel", ""));
            f.getParentFile().mkdirs();
            try (OutputStream out = new FileOutputStream(f)) { out.write(Base64.decode(call.getString("data", ""), Base64.DEFAULT)); }
            return null;
        });
    }

    @PluginMethod
    public void extRemove(PluginCall call) {
        work(call, () -> { wipe(ext(call.getString("id", ""), null)); return null; });
    }

    @PluginMethod
    public void extList(PluginCall call) {
        work(call, () -> {
            JSArray out = new JSArray();
            String[] l = new File(getContext().getFilesDir(), "extensions").list();
            if (l != null) for (String s : l) out.put(s);
            return new JSObject().put("ids", out);
        });
    }

    @PluginMethod
    public void extRead(PluginCall call) {
        work(call, () -> {
            File f = ext(call.getString("id", ""), call.getString("rel", ""));
            if (!f.isFile()) return new JSObject().put("data", JSObject.NULL);
            try (InputStream in = new FileInputStream(f)) { return new JSObject().put("data", b64(all(in, MAX_DOWNLOAD))); }
        });
    }

    // --- updates -------------------------------------------------------------------------------------
    @PluginMethod
    public void update(PluginCall call) {
        work(call, () -> {
            String url = call.getString("url", ""), want = call.getString("sha256", "");
            if (!url.startsWith(RELEASES)) throw new IOException("The update is not from the official releases");
            File dir = new File(getContext().getCacheDir(), "update"), apk = new File(dir, "IngUn-Text-Editor.apk");
            if (!apk.isFile() || !want.equalsIgnoreCase(sha256(apk))) {
                dir.mkdirs();
                HttpURLConnection c = connect(url);
                try (InputStream in = c.getInputStream(); OutputStream out = new FileOutputStream(apk)) {
                    long size = c.getContentLengthLong(), got = 0;
                    int last = -1;
                    byte[] b = new byte[65536];
                    for (int n; (n = in.read(b)) > 0; ) {
                        out.write(b, 0, n);
                        got += n;
                        if (got > MAX_DOWNLOAD) throw new IOException("Too large");
                        int pct = size > 0 ? (int) (got * 100 / size) : 0;
                        if (pct != last) notifyListeners("progress", new JSObject().put("percent", last = pct));
                    }
                } finally { c.disconnect(); }
                if (!want.equalsIgnoreCase(sha256(apk))) { apk.delete(); throw new IOException("The download does not match its checksum and was deleted"); }
            }
            Uri u = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", apk);
            // Only Android's installer answers this. ACTION_VIEW also reaches apps that open files, this one included.
            getActivity().startActivity(new Intent(Intent.ACTION_INSTALL_PACKAGE).setDataAndType(u, "application/vnd.android.package-archive").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
            return null;
        });
    }

    private static String sha256(File f) throws Exception {
        MessageDigest d = MessageDigest.getInstance("SHA-256");
        try (InputStream in = new FileInputStream(f)) { byte[] b = new byte[65536]; for (int n; (n = in.read(b)) > 0; ) d.update(b, 0, n); }
        StringBuilder s = new StringBuilder();
        for (byte x : d.digest()) s.append(String.format("%02x", x));
        return s.toString();
    }

    // --- window -----------------------------------------------------------------------------------------
    @PluginMethod
    public void bars(PluginCall call) {
        int bg = Color.parseColor(call.getString("bg", "#0B1030"));
        getActivity().runOnUiThread(() -> {
            getActivity().getWindow().getDecorView().setBackgroundColor(bg);
            // Judged by the colour itself: a light theme can still have a dark top bar.
            boolean light = Color.luminance(bg) > 0.4;
            WindowInsetsControllerCompat c = WindowCompat.getInsetsController(getActivity().getWindow(), getActivity().getWindow().getDecorView());
            c.setAppearanceLightStatusBars(light);
            c.setAppearanceLightNavigationBars(light);
            call.resolve();
        });
    }

    @PluginMethod
    public void exit(PluginCall call) {
        getActivity().runOnUiThread(() -> { getActivity().moveTaskToBack(true); call.resolve(); });
    }
}
