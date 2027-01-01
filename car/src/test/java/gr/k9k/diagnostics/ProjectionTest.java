package gr.k9k.diagnostics;

import static org.junit.Assert.*;
import android.os.SystemClock;
import androidx.car.app.CarContext;
import androidx.car.app.Screen;
import androidx.car.app.model.PaneTemplate;
import androidx.car.app.model.Row;
import androidx.car.app.testing.ScreenController;
import androidx.car.app.testing.TestCarContext;
import androidx.lifecycle.Lifecycle;
import java.lang.ref.WeakReference;
import java.lang.reflect.Field;
import java.util.List;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;
import org.robolectric.annotation.LooperMode;

@RunWith(RobolectricTestRunner.class)
@Config(sdk=34)
@LooperMode(LooperMode.Mode.PAUSED)
public class ProjectionTest {
    private List<Row> rows(Screen screen){
        PaneTemplate p=(PaneTemplate)screen.onGetTemplate();
        assertEquals(3,p.getPane().getRows().size());
        assertTrue(p.getPane().getActions().isEmpty());
        return p.getPane().getRows();
    }
    private String value(Row r){return r.getTexts().get(0).toString();}

    @Test public void connectedDeviceStatus() throws Exception {
        TestCarContext ctx=TestCarContext.createCarContext(RuntimeEnvironment.getApplication());
        java.lang.reflect.Constructor<?> ctor=Class.forName("gr.k9k.diagnostics.DoctorCarService$Status")
            .getDeclaredConstructor(CarContext.class);
        ctor.setAccessible(true);
        Screen screen=(Screen)ctor.newInstance(ctx);
        ScreenController controller=new ScreenController(screen);
        controller.moveToState(Lifecycle.State.STARTED);
        assertTrue(value(rows(screen).get(0)).contains("στάση"));
        MainActivity phone=Robolectric.buildActivity(MainActivity.class).get();
        Field port=MainActivity.class.getDeclaredField("socket");
        port.setAccessible(true);
        port.set(phone,new ElmPort(){
            public void connect(){} public void close(){} public boolean isConnected(){return true;}
            public void write(byte[] msg){throw new AssertionError();}
            public int read(){throw new AssertionError();}
        });
        Field feed=MainActivity.class.getDeclaredField("car");feed.setAccessible(true);
        CarTelemetry car=(CarTelemetry)feed.get(phone);
        MainActivity.active=new WeakReference<>(phone);
        try{
            car.bind("7E8");
            long t=car.token(),now=SystemClock.elapsedRealtime();
            car.accept(t,"010C","7E8 04 41 0C 0C 80",now,now);
            car.accept(t,"010B","7E8 03 41 0B B4",now,now);
            car.accept(t,"0133","7E8 03 41 33 64",now,now);
            car.accept(t,"0142","7E8 04 41 42 36 B0",now,now);
            List<Row> live=rows(screen);
            assertEquals("800 rpm",value(live.get(0)));
            assertEquals("0,80 bar",value(live.get(1)));
            assertEquals("14,00 V",value(live.get(2)));
            ctx.getSharedPreferences("projection",0).edit().putBoolean("english",true).commit();
            assertEquals("0.80 bar",value(rows(screen).get(1)));
            car.bind("");
            assertTrue(value(rows(screen).get(0)).contains("parked"));
            assertEquals("—",value(rows(screen).get(1)));
        }finally{
            MainActivity.active.clear();
            controller.moveToState(Lifecycle.State.DESTROYED);
        }
    }
}
