package gr.k9k.diagnostics;

import java.io.IOException;

/** Serial transport used by identification and data acquisition. */
final class ReadChannel {
    private ReadChannel() {}
    interface Active { boolean ok(); }
    interface Link { String exchange(String command) throws IOException; }
}
