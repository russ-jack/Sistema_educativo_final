package pe.idat.security;

import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.List;

@Configuration
public class SecurityConfig {

    private final JwtFilter jwtFilter;

    public SecurityConfig(JwtFilter jwtFilter) {
        this.jwtFilter = jwtFilter;
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
            .cors(cors -> cors.configurationSource(corsConfigurationSource()))
            .csrf(csrf -> csrf.disable())
            .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .exceptionHandling(errors -> errors
                .authenticationEntryPoint((request, response, exception) ->
                    response.sendError(HttpServletResponse.SC_UNAUTHORIZED, "Autenticación requerida o token inválido"))
                .accessDeniedHandler((request, response, exception) ->
                    response.sendError(HttpServletResponse.SC_FORBIDDEN, "No tienes permisos para esta operación"))
            )
            .authorizeHttpRequests(auth -> auth
                .requestMatchers("/api/auth/**").permitAll()
                .requestMatchers("/api/roles/**").hasRole("ADMIN")
                .requestMatchers("/api/users/**").hasRole("ADMIN")
                .requestMatchers(HttpMethod.GET, "/api/docentes/**").hasAnyRole("ADMIN", "DOCENTE")
                .requestMatchers("/api/docentes/**").hasRole("ADMIN")
                .requestMatchers(HttpMethod.GET, "/api/alumnos").hasAnyRole("ADMIN", "DOCENTE")
                .requestMatchers(HttpMethod.GET, "/api/alumnos/**").authenticated()
                .requestMatchers("/api/alumnos/**").hasRole("ADMIN")
                .requestMatchers(HttpMethod.GET, "/api/secciones/**").authenticated()
                .requestMatchers("/api/secciones/**").hasRole("ADMIN")
                .requestMatchers(HttpMethod.GET, "/api/courses/**").authenticated()
                .requestMatchers("/api/courses/**").hasRole("ADMIN")
                .requestMatchers(HttpMethod.GET, "/api/asignaciones/**").hasAnyRole("ADMIN", "DOCENTE")
                .requestMatchers("/api/asignaciones/**").hasRole("ADMIN")
                .requestMatchers(HttpMethod.GET, "/api/matriculas").hasAnyRole("ADMIN", "DOCENTE")
                .requestMatchers(HttpMethod.GET, "/api/matriculas/alumno/**").authenticated()
                .requestMatchers(HttpMethod.GET, "/api/matriculas/**").hasAnyRole("ADMIN", "DOCENTE")
                .requestMatchers("/api/matriculas/**").hasRole("ADMIN")
                .requestMatchers(HttpMethod.GET, "/api/notas").hasAnyRole("ADMIN", "DOCENTE")
                .requestMatchers(HttpMethod.GET, "/api/notas/alumno/**", "/api/notas/promedio").authenticated()
                .requestMatchers(HttpMethod.GET, "/api/notas/**").hasAnyRole("ADMIN", "DOCENTE")
                .requestMatchers("/api/notas/**").hasAnyRole("ADMIN", "DOCENTE")
                .requestMatchers("/api/reports/**").hasAnyRole("ADMIN", "DOCENTE")
                .anyRequest().authenticated()
            )
            .addFilterBefore(jwtFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOrigins(List.of("http://localhost:4200"));
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("*"));
        config.setAllowCredentials(true);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }
}
