package gr.k9k.diagnostics;

import android.content.Intent;
import android.os.Handler;
import android.os.Looper;
import androidx.car.app.CarAppService;
import androidx.car.app.CarContext;
import androidx.car.app.Screen;
import androidx.car.app.Session;
import androidx.car.app.model.Action;
import androidx.car.app.model.Pane;
import androidx.car.app.model.PaneTemplate;
import androidx.car.app.model.Row;
import androidx.car.app.model.Template;
import androidx.car.app.validation.HostValidator;
import androidx.lifecycle.DefaultLifecycleObserver;
import androidx.lifecycle.LifecycleOwner;

/** Host-rendered status of a connected ELM327. No controls or adapter selection in the car. */
public final class DoctorCarService extends CarAppService {
    @Override public HostValidator createHostValidator(){
        return new HostValidator.Builder(this)
            .addAllowedHosts(androidx.car.app.R.array.hosts_allowlist_sample).build();
    }
    @Override public Session onCreateSession(){
        return new Session(){
            @Override public Screen onCreateScreen(Intent intent){return new Status(getCarContext());}
        };
    }
    private static final class Status extends Screen implements DefaultLifecycleObserver {
        private final Handler ui=new Handler(Looper.getMainLooper());
        private volatile boolean visible;
        private String drawn="";
        private final Runnable tick=new Runnable(){
            @Override public void run(){
                if(!visible)return;
                MainActivity phone=MainActivity.active.get();
                if(phone!=null)phone.pollCar(()->visible);
                if(!drawn.equals(key(frame())))invalidate();
                ui.postDelayed(this,500);
            }
        };
        Status(CarContext context){super(context);getLifecycle().addObserver(this);}
        @Override public void onStart(LifecycleOwner owner){
            if(!visible){visible=true;ui.post(tick);}
        }
        @Override public void onStop(LifecycleOwner owner){
            visible=false;ui.removeCallbacks(tick);
        }
        @Override public void onDestroy(LifecycleOwner owner){onStop(owner);}
        private String[] frame(){
            MainActivity phone=MainActivity.active.get();
            boolean en=getCarContext().getSharedPreferences("projection",0).getBoolean("english",false);
            CarTelemetry.Frame f=phone==null?null:phone.carFrame(en);
            String empty=en?"Unavailable":"Μη διαθέσιμο";
            String parked=en?"When parked, open Live data on phone":"Σε στάση, άνοιξε Μετρήσεις στο κινητό";
            boolean waiting=f!=null&&f.rpm==null&&f.boost==null&&f.volts==null;
            return new String[]{
                en?"ELM327 · Engine speed":"ELM327 · Στροφές",
                f==null?parked:waiting?(en?"Waiting for ECU":"Αναμονή για ECU"):f.rpm==null?empty:f.rpm,
                en?"Turbo boost":"Πίεση τούρμπο",f==null||f.boost==null?"—":f.boost,
                en?"ECU voltage":"Τάση ECU",f==null||f.volts==null?"—":f.volts
            };
        }
        private String key(String[] fields){return java.util.Arrays.toString(fields);}
        @Override public Template onGetTemplate(){
            String[] fields=frame();
            drawn=key(fields);
            // Keeping row titles and count constant allows in-place refreshes.
            Pane.Builder pane=new Pane.Builder();
            for(int i=0;i<fields.length;i+=2)
                pane.addRow(new Row.Builder().setTitle(fields[i]).addText(fields[i+1]).build());
            return new PaneTemplate.Builder(pane.build()).setTitle("Dci Doctor")
                .setHeaderAction(Action.APP_ICON).build();
        }
    }
}
