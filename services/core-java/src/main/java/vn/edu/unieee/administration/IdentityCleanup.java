package vn.edu.unieee.administration;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import vn.edu.unieee.common.keycloak.KeycloakAccountProvisioner;

@Component
@RequiredArgsConstructor
@Slf4j
public class IdentityCleanup {
    private final JdbcTemplate jdbc;
    private final KeycloakAccountProvisioner identities;

    @Scheduled(fixedDelay = 30000)
    public void retry() {
        jdbc.queryForList("select subject from account.pending_identity_deletions order by queued_at limit 50",
            String.class).forEach(this::remove);
    }

    void remove(String subject) {
        try {
            identities.deleteUser(subject);
            jdbc.update("delete from account.pending_identity_deletions where subject=?", subject);
        } catch (RuntimeException ex) {
            log.warn("Keycloak deletion pending, will retry", ex);
        }
    }
}
