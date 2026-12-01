package com.devtrack.security;

import com.devtrack.entity.Role;
import com.devtrack.entity.User;
import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.MACSigner;
import com.nimbusds.jose.crypto.MACVerifier;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.text.ParseException;
import java.time.Instant;
import java.util.Date;

@Service
public class JwtService {

    private final JwtProperties properties;
    private final SecretKey key;

    public JwtService(JwtProperties properties) {
        this.properties = properties;
        this.key = new SecretKeySpec(properties.secret().getBytes(StandardCharsets.UTF_8), "HmacSHA256");
    }

    public String createToken(User user) {
        Instant now = Instant.now();
        Instant expiresAt = now.plus(properties.expiration());
        JWTClaimsSet claims = new JWTClaimsSet.Builder()
                .subject(user.getEmail())
                .issuer(properties.issuer())
                .issueTime(Date.from(now))
                .expirationTime(Date.from(expiresAt))
                .claim("uid", user.getId())
                .claim("role", user.getRole().name())
                .build();
        SignedJWT jwt = new SignedJWT(new JWSHeader(JWSAlgorithm.HS256), claims);
        try {
            jwt.sign(new MACSigner(key.getEncoded()));
        } catch (JOSEException e) {
            throw new IllegalStateException("Impossible de signer le jeton JWT", e);
        }
        return jwt.serialize();
    }

    public JwtPayload parse(String token) {
        try {
            SignedJWT jwt = SignedJWT.parse(token);
            if (!jwt.verify(new MACVerifier(key.getEncoded()))) {
                throw new InvalidTokenException("Signature invalide");
            }
            JWTClaimsSet claims = jwt.getJWTClaimsSet();
            if (!properties.issuer().equals(claims.getIssuer())) {
                throw new InvalidTokenException("Emetteur invalide");
            }
            Date expiration = claims.getExpirationTime();
            if (expiration == null || expiration.toInstant().isBefore(Instant.now())) {
                throw new InvalidTokenException("Jeton expire");
            }
            Long userId = claims.getLongClaim("uid");
            String role = claims.getStringClaim("role");
            if (userId == null || role == null || claims.getSubject() == null) {
                throw new InvalidTokenException("Jeton incomplet");
            }
            return new JwtPayload(userId, claims.getSubject(), Role.valueOf(role), expiration.toInstant());
        } catch (ParseException | JOSEException | IllegalArgumentException e) {
            throw new InvalidTokenException("Jeton invalide", e);
        }
    }

    public long expiresInSeconds() {
        return properties.expiration().toSeconds();
    }
}
