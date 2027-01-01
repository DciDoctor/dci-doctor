package gr.k9k.diagnostics;

import android.app.Activity;

import android.content.Intent;
import android.graphics.Color;
import android.os.*;
import android.view.*;
import android.webkit.*;
import android.widget.FrameLayout;
import java.io.*;

import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicBoolean;
import java.lang.ref.WeakReference;
import java.nio.charset.StandardCharsets;
import org.json.*;

public final class MainActivity extends Activity {
    static volatile WeakReference<MainActivity> active=new WeakReference<>(null);
    private final CarTelemetry car=new CarTelemetry();
    private final AtomicBoolean carRequest=new AtomicBoolean();
    private static long now(){return SystemClock.elapsedRealtime();}
    CarTelemetry.Frame carFrame(boolean en){
        ElmPort link=socket;
        return destroyed||!car.ready()||link==null||!link.isConnected()?null:car.snapshot(now(),en);
    }
    void pollCar(ReadChannel.Active visible){
        ElmPort link=socket;
        final int owner=generation;
        final long ticket=car.token();
        if(destroyed||!car.ready()||link==null||!link.isConnected()||!carRequest.compareAndSet(false,true))return;
        try{
            worker.execute(()->{
                try{
                    if(!visible.ok()||destroyed||owner!=generation||socket!=link)return;
                    String pid=car.next(ticket,now());
                    if(pid==null||!Commands.allowed(pid))return;
                    long sent=now();
                    String raw=link.exchange(pid,timer);
                    if(visible.ok()&&owner==generation&&socket==link)car.accept(ticket,pid,raw,sent,now());
                }catch(IOException ex){
                    synchronized(MainActivity.this){if(owner==generation&&socket==link)reset();}
                }finally{carRequest.set(false);}
            });
        }catch(RejectedExecutionException stopped){carRequest.set(false);}
    }
    private final ElmDevices devices=new ElmDevices(this,this::emit);
    private final ExecutorService worker=Executors.newSingleThreadExecutor();
    private final ScheduledExecutorService timer=Executors.newSingleThreadScheduledExecutor();
    private final Handler ui=new Handler(Looper.getMainLooper());
    private volatile ElmPort socket;
    private volatile int generation;
    private volatile boolean destroyed,foreground;
    private volatile long focusVersion;
    private AuditLink audit=new AuditLink(); // confined to the ELM worker
    private final SignalReader signals=new SignalReader(()->getAssets().open("parameters.pack",android.content.res.AssetManager.ACCESS_RANDOM));
    private WebView web;
    private boolean hadStopped;
    // Access only on the main thread. A queued bridge call cannot keep a
    // stopped Activity awake or change the device's global timeout.
    private boolean screenRequested;
    private void updateDisplay(){
        if(destroyed)return;
        if(foreground&&screenRequested)getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }
    private static final int EXPORT_MEASUREMENTS=4102;
    private String pendingCsv;
    private boolean csvBom;
    private int csvId;
    private static final String APP_URL="https://k9k.invalid/index.html";
    @Override public void onCreate(Bundle b){
        super.onCreate(b);
        FrameLayout root=new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(255,247,239));
        web=new WebView(this);
        root.addView(web,new FrameLayout.LayoutParams(-1,-1));
        if(Build.VERSION.SDK_INT>=35)root.setOnApplyWindowInsetsListener((v,ins)->{
            android.graphics.Insets a=ins.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
            v.setPadding(a.left,a.top,a.right,a.bottom);
            return WindowInsets.CONSUMED;
        });
        setContentView(root);
        web.setWebViewClient(new WebViewClient(){
            // Stream the full offline catalog without making a large data URL.
            @Override public WebResourceResponse shouldInterceptRequest(WebView w,WebResourceRequest r){
                if(APP_URL.equals(r.getUrl().toString())&&r.isForMainFrame()){
                    try{return new WebResourceResponse("text/html","UTF-8",getAssets().open("index.html"));}
                    catch(IOException ignored){}
                }
                return new WebResourceResponse("text/plain","UTF-8",new ByteArrayInputStream(new byte[0]));
            }
            @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){return true;}
        });
        WebSettings s=web.getSettings();
        s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);
        s.setAllowContentAccess(false);s.setAllowFileAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setBlockNetworkLoads(true);
        web.addJavascriptInterface(new Bridge(),"K9K");
        active=new WeakReference<>(this);
        web.loadUrl(APP_URL);
    }
    private void emit(int id,boolean ok,String text){
        ui.post(()->{if(!destroyed)web.evaluateJavascript("window.receive && receive("+id+","+ok+","+JSONObject.quote(text)+")",null);});
    }
    private void close(ElmPort s){if(s!=null)s.close();}
    private synchronized void reset(){car.bind("");signals.cancel();generation++;ElmPort old=socket;socket=null;close(old);}
    @Override public void onRequestPermissionsResult(int code,String[] p,int[] grant){
        super.onRequestPermissionsResult(code,p,grant);
        if(code==9)devices.permissionResult(grant);
    }
    private void connect(String address,int g)throws IOException{
        ElmPort s=devices.port(address);
        synchronized(this){if(g!=generation){close(s);throw new IOException();}socket=s;}
        ScheduledFuture<?> cancel=timer.schedule(s::close,s instanceof BleElm?28:14,TimeUnit.SECONDS);
        try{s.connect();}finally{cancel.cancel(false);}
    }
    private String readExchange(String cmd)throws IOException{
        ElmPort s=socket;
        if(s==null)throw new IOException("Δεν υπάρχει σύνδεση με τον ELM327.");
        return s.exchange(cmd,timer);
    }
    public final class Bridge {
        private final Archive storage=new Archive(getFilesDir());
        @JavascriptInterface public void carLanguage(boolean english){
            getSharedPreferences("projection",MODE_PRIVATE).edit().putBoolean("english",english).apply();
        }
        @JavascriptInterface public void carSource(String source){
            synchronized(MainActivity.this){
                car.bind(!destroyed&&socketOpen()?source:"");
            }
        }
        @JavascriptInterface public boolean socketOpen(){
            ElmPort s=socket;
            return s!=null&&s.isConnected();
        }
        @JavascriptInterface public boolean archivePut(String key,String body,String summary,String text){return storage.put(key,body,summary,text);}
        @JavascriptInterface public String archiveGet(String key){return storage.get(key);}
        @JavascriptInterface public String archiveList(){return storage.list();}
        @JavascriptInterface public boolean archiveDelete(String key){return storage.deleteScan(key);}
        @JavascriptInterface public void appearance(String background,boolean night){
            if(background==null||!background.matches("#[0-9A-Fa-f]{6}"))return;
            int color=Color.parseColor(background);
            ui.post(()->{
                if(destroyed)return;
                View bars=getWindow().getDecorView();
                int light=View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                int flags=bars.getSystemUiVisibility();
                bars.setSystemUiVisibility(night?(flags&~light):(flags|light));
                getWindow().setStatusBarColor(color);getWindow().setNavigationBarColor(color);
                if(web.getParent() instanceof View)((View)web.getParent()).setBackgroundColor(color);
                web.setBackgroundColor(color);
            });
        }
        @JavascriptInterface public void request(int id,String action,String data){
            if(destroyed)return;
            if(action.equals("exportCsv")||action.equals("exportAudit")){
                ui.post(()->{
                    boolean csv=action.equals("exportCsv");
                    boolean html=!csv&&data!=null&&(data.startsWith("<!doctype html><html lang=\"el\">") || data.startsWith("<!doctype html><html lang=\"en\">"));
                    if(pendingCsv!=null||data==null||data.length()>(csv?500000:4000000)||
                       !(csv?data.startsWith("Time,Signal,Label,Value,Unit,Demo\r\n"):html||data.startsWith("{\n  \"version\": 1,"))){
                        emit(id,false,"Η εξαγωγή δεν είναι διαθέσιμη.");return;
                    }
                    try{
                        pendingCsv=data;csvId=id;csvBom=csv;
                        Intent create=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                            .setType(csv?"text/csv":html?"text/html":"application/json")
                            .putExtra(Intent.EXTRA_TITLE,(csv?"Dci-Doctor-":"Dci-Doctor-Audit-")+System.currentTimeMillis()+(csv?".csv":html?".html":".json"));
                        startActivityForResult(create,EXPORT_MEASUREMENTS);
                    }catch(Exception e){pendingCsv=null;emit(id,false,"Δεν άνοιξε η επιλογή αρχείου.");}
                });return;
            }
            if(action.equals("devices")){
                ui.post(()->{if(!destroyed)devices.request(id,data);});return;
            }
            if(action.equals("settings")){
                ui.post(()->{
                    try{
                        startActivity(new Intent("wifi".equals(data)?android.provider.Settings.ACTION_WIFI_SETTINGS:android.provider.Settings.ACTION_BLUETOOTH_SETTINGS));
                        emit(id,true,"");
                    }catch(Exception ex){emit(id,false,"Η ενέργεια δεν είναι διαθέσιμη.");}
                });return;
            }
            if(action.equals("stopSignals")){signals.cancel();emit(id,true,"REQUESTED");return;}
            if(action.equals("close")){reset();emit(id,true,"");return;}
            if(action.equals("open"))reset();
            final int g=generation;
            final long focus=focusVersion;
            final long signalTicket=signals.guard();
            final long carTicket=car.token();
            worker.execute(()->{
                try{
                    if(g!=generation)throw new IOException();
                    String value="";
                    ReadChannel.Active active=()->!destroyed&&foreground&&focus==focusVersion&&generation==g;
                    if(action.equals("open")){audit=new AuditLink();connect(data,g);}
                    else if(action.equals("auditRead"))value=audit.read(data,MainActivity.this::readExchange,active);
                    else if(action.equals("auditEnd")){audit.end(MainActivity.this::readExchange);value="OK";}
                    else if(action.equals("identifyModule"))value=ModuleRead.run(data,MainActivity.this::readExchange,active);
                    else if(action.equals("signals"))value=signals.run(data,MainActivity.this::readExchange,active,signalTicket);
                    else if(action.equals("signalBook"))value=signals.page(data);
                    else if(action.equals("signalSelection"))value=signals.selection(data);
                    else if(action.equals("send")&&(Commands.allowed(data)||MeasureReads.allowed(data))){
                        long sent=now();
                        value=readExchange(data);
                        if(data.startsWith("01"))car.accept(carTicket,data,value,sent,now());
                    }
                    else{emit(id,false,"Μη επιτρεπτή εντολή.");return;}
                    if(g!=generation)throw new IOException();
                    emit(id,true,value);
                }catch(Exception e){
                    synchronized(MainActivity.this){
                        if(g==generation){reset();emit(id,false,e instanceof IOException&&e.getMessage()!=null?e.getMessage():"Η σύνδεση απέτυχε. Έλεγξε τον αντάπτορα και τις άδειες σύνδεσης.");}
                        else emit(id,false,"Η σύνδεση διακόπηκε.");
                    }
                }
            });
        }
        @JavascriptInterface public void keepAwake(boolean on){
            ui.post(()->{if(!destroyed){screenRequested=on;updateDisplay();}});
        }
        @JavascriptInterface public void exit(){ui.post(()->finish());}
    }
    @Override protected void onActivityResult(int requestCode,int resultCode,Intent data){
        super.onActivityResult(requestCode,resultCode,data);
        if(requestCode!=EXPORT_MEASUREMENTS||pendingCsv==null)return;
        final int request=csvId;
        final String body=(csvBom?"\uFEFF":"")+pendingCsv;
        pendingCsv=null;
        if(resultCode!=RESULT_OK||data==null||data.getData()==null){
            emit(request,true,"");return;
        }
        final android.net.Uri uri=data.getData();
        worker.execute(()->{
            try{
                try(OutputStream stream=getContentResolver().openOutputStream(uri,"wt")){
                    if(stream==null)throw new IOException();
                    stream.write(body.getBytes(StandardCharsets.UTF_8));
                }
                emit(request,true,"OK");
            }catch(Exception e){emit(request,false,"Η αποθήκευση CSV απέτυχε.");}
        });
    }
    @Override public void onBackPressed(){web.evaluateJavascript("window.goBack ? goBack() : K9K.exit()",null);}
    @Override protected void onResume(){
        super.onResume();foreground=true;updateDisplay();
        web.evaluateJavascript("typeof liveAlerts!=='undefined' && liveAlerts.foregroundChanged(true)",null);
        if(hadStopped){hadStopped=false;web.evaluateJavascript("window.resumeLink && resumeLink()",null);}
    }
    @Override protected void onPause(){
        foreground=false;updateDisplay();focusVersion++;signals.cancel();
        web.evaluateJavascript("typeof sensorAudit!=='undefined' && sensorAudit.cancel()",null);
        web.evaluateJavascript("typeof liveAlerts!=='undefined' && liveAlerts.foregroundChanged(false)",null);
        super.onPause();
    }
    @Override protected void onStop(){devices.stop();hadStopped=true;super.onStop();web.evaluateJavascript("window.suspendLink && suspendLink()",null);}
    @Override public void onDestroy(){if(active.get()==this)active.clear();screenRequested=false;updateDisplay();destroyed=true;devices.stop();reset();worker.shutdownNow();timer.shutdownNow();web.destroy();super.onDestroy();}
}
