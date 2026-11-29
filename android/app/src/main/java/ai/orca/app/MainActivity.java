package ai.orca.app;

import android.app.Activity;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.View;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Button;
import android.graphics.Color;
import android.view.inputmethod.InputMethodManager;
import android.content.Context;

public class MainActivity extends Activity {
    private WebView webView;
    private SharedPreferences prefs;
    private static final String DEFAULT_URL = "http://127.0.0.1:3000";

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        prefs = getSharedPreferences("orca", MODE_PRIVATE);
        openUrl(prefs.getString("url", DEFAULT_URL));
    }

    private void openUrl(String url) {
        webView = new WebView(this);
        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        webView.setWebViewClient(new WebViewClient());
        webView.setBackgroundColor(Color.rgb(250,250,250));
        setContentView(webView);
        webView.loadUrl(normalize(url));
    }

    private String normalize(String value) {
        String u = value.trim();
        if (!u.startsWith("http://") && !u.startsWith("https://")) u = "http://" + u;
        return u;
    }

    private void showServerSettings() {
        final EditText input = new EditText(this);
        input.setSingleLine(true);
        input.setText(prefs.getString("url", DEFAULT_URL));
        input.setHint("http://192.168.x.x:3000");
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        int pad = 32; box.setPadding(pad,pad,pad,pad);
        TextView title = new TextView(this); title.setText("Orca AI server"); title.setTextSize(20); box.addView(title);
        box.addView(input);
        Button save = new Button(this); save.setText("Connect"); box.addView(save);
        save.setOnClickListener(v -> { prefs.edit().putString("url", input.getText().toString().trim()).apply(); openUrl(input.getText().toString()); });
        setContentView(box);
        input.requestFocus();
        ((InputMethodManager)getSystemService(Context.INPUT_METHOD_SERVICE)).showSoftInput(input, InputMethodManager.SHOW_IMPLICIT);
    }

    @Override public boolean onKeyDown(int keyCode, KeyEvent event) {
        if (keyCode == KeyEvent.KEYCODE_BACK && webView != null && webView.canGoBack()) { webView.goBack(); return true; }
        return super.onKeyDown(keyCode, event);
    }
}
