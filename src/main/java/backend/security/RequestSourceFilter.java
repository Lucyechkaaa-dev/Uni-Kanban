package backend.security;

import backend.services.RequestSource;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

/** Remembers the X-Client-Id header of a request while it is handled (see RequestSource). */
@Component
public class RequestSourceFilter extends OncePerRequestFilter {

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        RequestSource.set(request.getHeader(RequestSource.HEADER));
        try {
            chain.doFilter(request, response);
        } finally {
            RequestSource.clear(); // the thread serves other requests next
        }
    }
}
