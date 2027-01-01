package gr.k9k.diagnostics;

import java.io.IOException;
import java.util.concurrent.*;

public final class ReadDeadlineTest {
    private static void check(boolean b) {
        if (!b) throw new AssertionError();
    }
    private static final class ManualTimer extends ScheduledThreadPoolExecutor {
        private long ms, next;
        private int closes, alarms;
        private Runnable alarm;
        ManualTimer() { super(1); setRemoveOnCancelPolicy(true); }
        @Override public ScheduledFuture<?> schedule(Runnable r, long delay, TimeUnit unit) {
            next = ms + unit.toMillis(delay);
            alarm = r;
            alarms++;
            return super.schedule(r, 1, TimeUnit.DAYS);
        }
        ReadDeadline start(String cmd, boolean read) {
            ms = closes = alarms = 0;
            return new ReadDeadline(this, ()->TimeUnit.MILLISECONDS.toNanos(ms),
                ()->closes++, cmd, read);
        }
        void fire(long t) {
            check(t >= next);
            ms = t;
            alarm.run();
        }
    }
    public static void main(String[] args) throws Exception {
        ManualTimer t = new ManualTimer();
        try {
            ReadDeadline r = t.start("22F190", true);
            check(t.next == 8000);
            t.ms = 6900;
            for (int i=0;i<12000;i++) r.received('A');
            check(t.alarms == 1);
            t.fire(8000);
            check(t.closes == 0 && t.next == 14900);
            t.ms = 12100;
            r.received('0');
            t.fire(14900);
            check(t.closes == 0 && t.next == 20100);
            t.ms = 17800;
            r.complete();
            t.fire(20100);
            check(t.closes == 0);

            r = t.start("010C",true);
            t.ms = 7500;
            for (int b:new int[]{0,13,10,9,32,255}) r.received(b);
            t.fire(8000);
            t.fire(8001);
            check(t.closes == 1);
            try { r.complete(); throw new AssertionError(); } catch(IOException expected) {}

            r = t.start("0100",true);
            check(t.next == 24000);
            t.ms = 25;
            r.received('0');
            t.fire(24000);
            check(t.closes == 1);

            r = t.start("0100",true);
            t.ms = 23100;
            r.received('1');
            t.fire(24000);
            check(t.closes == 0 && t.next == 31100);
            t.ms = 30000;
            r.received('2');
            t.fire(31100);
            check(t.next == 32000);
            t.fire(32000);
            check(t.closes == 1);

            for (boolean read:new boolean[]{false,true}) {
                r = t.start(read ? "ATZ" : "22F190",read);
                t.ms = 7900;
                r.received('1');
                t.fire(8000);
                check(t.closes == 1);
            }
            r = t.start("010C",true);
            t.ms = 8001;
            try { r.received('1'); throw new AssertionError(); } catch(IOException expected) {}
            r.cancel();
            t.fire(8100);
            check(t.closes == 0);
            System.out.println("ELM read deadline OK: 17.8s active read, stale callbacks, 8s silence, 24s discovery, 32s cap, fixed timeouts, expired data and cancellation.");
        } finally { t.shutdownNow(); }
    }
}
