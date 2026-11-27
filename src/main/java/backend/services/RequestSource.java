package backend.services;

import java.util.regex.Pattern;

/**
 * The browser tab that sent the request being handled: the X-Client-Id header, a random id each tab makes
 * for itself. RequestSourceFilter sets it for the time of one request; BoardEvents puts it into every live
 * event as "source". The tab that made a change already shows it, so it skips the echo instead of reading
 * the card or the board again.
 */
public final class RequestSource {

    public static final String HEADER = "X-Client-Id";

    private static final Pattern VALID = Pattern.compile("[A-Za-z0-9._-]{1,64}");
    private static final ThreadLocal<String> CURRENT = new ThreadLocal<>();

    private RequestSource() {
    }

    /** The id of the tab of the current request, or null (no header, a bad header, or no request at all). */
    public static String current() {
        return CURRENT.get();
    }

    /** Anything that does not look like an id is ignored, so the header cannot smuggle text into the events. */
    public static void set(String clientId) {
        if (clientId != null && VALID.matcher(clientId).matches()) {
            CURRENT.set(clientId);
        } else {
            CURRENT.remove();
        }
    }

    public static void clear() {
        CURRENT.remove();
    }
}
