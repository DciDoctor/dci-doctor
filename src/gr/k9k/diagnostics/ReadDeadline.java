package gr.k9k.diagnostics;

import java.io.IOException;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;
import java.util.function.LongSupplier;

/** One alarm per exchange. Only a progressing diagnostic read can extend it.
 * Never inject traffic into an in-flight reply or retry a command. */
final class ReadDeadline implements Runnable {
    private final ScheduledExecutorService timer;
    private final LongSupplier clock;
    private final Runnable abort;
    private static final long IDLE = TimeUnit.SECONDS.toNanos(8);
    private final long start, initial, maximum;
    private final boolean extend;
    private long last;
    private ScheduledFuture<?> alarm;
    private boolean closed;

    ReadDeadline(ScheduledExecutorService timer, LongSupplier clock, Runnable abort,
                 String command, boolean reading) {
        this.timer = timer;
        this.clock = clock;
        this.abort = abort;
        extend = reading && !command.startsWith("AT");
        initial = "0100".equals(command) ? TimeUnit.SECONDS.toNanos(24) : IDLE;
        maximum = extend ? TimeUnit.SECONDS.toNanos(32) : initial;
        start = last = clock.getAsLong();
        synchronized (this) {
            alarm = timer.schedule(this, initial, TimeUnit.NANOSECONDS);
        }
    }

    private long left(long now) {
        long elapsed = now - start;
        // Keep the initial discovery window even if the ELM echoes early.
        return Math.min(maximum - elapsed, Math.max(initial - elapsed, IDLE - (now - last)));
    }

    // Ignore blank lines, control characters and serial noise.
    synchronized void received(int b) throws IOException {
        if (closed) throw new IOException();
        if (!extend || b <= 32 || b >= 127) return;
        long now = clock.getAsLong();
        if (left(now) <= 0) throw new IOException();
        last = now;
    }

    synchronized void complete() throws IOException {
        if (closed || left(clock.getAsLong()) <= 0) throw new IOException();
        cancel();
    }

    synchronized void cancel() {
        closed = true;
        alarm.cancel(false);
    }

    @Override public void run() {
        synchronized (this) {
            if (closed) return;
            long remaining = left(clock.getAsLong());
            if (remaining > 0) {
                alarm = timer.schedule(this, remaining, TimeUnit.NANOSECONDS);
                return;
            }
            closed = true;
        }
        abort.run();
    }
}
