package vn.edu.unieee.administration;

import static vn.edu.unieee.administration.RecordsController.Action.*;
import static vn.edu.unieee.administration.RecordType.*;

import java.sql.Timestamp;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;
import vn.edu.unieee.administration.RecordsController.Action;
import vn.edu.unieee.administration.RecordsController.Item;
import vn.edu.unieee.administration.RecordsController.Result;
import vn.edu.unieee.common.academic.AcademicConflict;
import vn.edu.unieee.common.academic.KmaAdmissions;
import vn.edu.unieee.common.cache.ReadThroughCache;
import vn.edu.unieee.common.cache.RedisCacheKeys;
import vn.edu.unieee.common.exception.UnieeeBusinessException;
import vn.edu.unieee.common.keycloak.KeycloakAccountProvisioner;

@Service
@RequiredArgsConstructor
@Slf4j
public class RecordsService {
    private final JdbcTemplate jdbc;
    private final TransactionTemplate transactions;
    private final KeycloakAccountProvisioner identities;
    private final IdentityCleanup cleanup;
    private final ReadThroughCache cache;
    private final RecordDependencies dependencies;

    public List<Item> list(RecordType type, boolean trash, String search, int offset) {
        String query = """
            select id, %s as code, %s as label, deleted_at from %s r
            where deleted_at is %s null and ( %s ilike ? or (%s) ilike ? )
            order by deleted_at desc, code, id limit 51 offset ?
            """.formatted(type.code, type.label, type.table, trash ? "not" : "", type.code, type.label);
        String pattern = "%" + search.trim() + "%";
        return jdbc.query(query, (rs, i) -> {
            Timestamp deleted = rs.getTimestamp("deleted_at");
            String code = rs.getString("code");
            return new Item(rs.getString("id"), code, rs.getString("label"),
                deleted == null ? null : deleted.toInstant(), type == FACULTY && KmaAdmissions.fixed(code));
        }, pattern, pattern, Math.max(0, offset));
    }

    Result tryChange(RecordType type, String id, Action action) {
        try {
            Object key = type.parseId(id);
            String subject = transactions.execute(tx -> change(type, key, action));
            if (subject != null) cleanup.remove(subject);
            return new Result(id, null);
        } catch (UnieeeBusinessException ex) {
            return new Result(id, ex.getMessage());
        } catch (DataAccessException ex) {
            log.warn("Could not {} {} {}", action, type, id, ex);
            return new Result(id, "Dữ liệu đang được sử dụng. Hãy tải lại danh sách và kiểm tra liên kết.");
        }
    }

    // Called inside the plan transaction after locking the term and checking draft status.
    void archiveSection(long id) {
        change(SECTION, id, ARCHIVE);
    }

    private String change(RecordType type, Object id, Action action) {
        boolean account = type == STUDENT || type == LECTURER;
        String select = "select " + type.code + " as code, " + type.status + " as state, deleted_at"
            + (account ? ", keycloak_sub" : "") + (type == SECTION ? ", term_id" : "")
            + " from " + type.table + " where id=? for update";
        var rows = jdbc.queryForList(select, id);
        if (rows.isEmpty() || (rows.getFirst().get("deleted_at") == null) != (action == ARCHIVE)) {
            throw new AcademicConflict("Bản ghi đã thay đổi. Hãy tải lại danh sách.");
        }
        var row = rows.getFirst();
        String code = (String) row.get("code");
        String status = (String) row.get("state");
        if (type == FACULTY && KmaAdmissions.fixed(code)) {
            throw new AcademicConflict("Không thể xóa khoa cố định của Học viện.");
        }
        dependencies.check(type, id, code, status, action);
        if (action == PURGE) {
            jdbc.update("delete from " + type.table + " where id=?", id);
        } else {
            String value = action == ARCHIVE ? "now()" : "null";
            jdbc.update("update " + type.table + " set deleted_at=" + value + ",updated_at=now() where id=?", id);
        }

        String subject = (String) row.get("keycloak_sub");
        if (subject != null && !subject.isBlank()) {
            if (action == PURGE) {
                jdbc.update("insert into account.pending_identity_deletions(subject) values (?)", subject);
                return subject;
            }
            boolean allowed = Set.of("ACTIVE", "ON_LEAVE", "GRADUATED").contains(status);
            boolean enable = action == RESTORE && allowed;
            identities.updateUserStatus(subject, enable);
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override public void afterCompletion(int result) {
                    if (result == STATUS_ROLLED_BACK && allowed) identities.updateUserStatus(subject, !enable);
                }
            });
        }
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override public void afterCommit() {
                switch (type) {
                    case COURSE -> cache.evict(RedisCacheKeys.catalogCourses(), RedisCacheKeys.catalogCourse((UUID) id),
                        RedisCacheKeys.catalogCoursePrerequisites((UUID) id));
                    case TERM -> cache.evict(RedisCacheKeys.catalogTerms(), RedisCacheKeys.catalogTerm((UUID) id),
                        RedisCacheKeys.catalogTermSections((UUID) id));
                    case SECTION -> cache.evict(RedisCacheKeys.catalogTermSections((UUID) row.get("term_id")),
                        RedisCacheKeys.catalogSectionDetail((Long) id), RedisCacheKeys.sectionSeats((Long) id));
                    default -> { }
                }
            }
        });
        return null;
    }
}
