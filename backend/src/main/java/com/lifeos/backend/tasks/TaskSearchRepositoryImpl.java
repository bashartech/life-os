package com.lifeos.backend.tasks;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.TypedQuery;
import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.CriteriaQuery;
import jakarta.persistence.criteria.Expression;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import java.util.ArrayList;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Repository;

@Repository
public class TaskSearchRepositoryImpl implements TaskSearchRepository {
    @PersistenceContext private EntityManager entityManager;

    @Override
    public Page<Task> findFiltered(Specification<Task> specification, Pageable pageable, String sortField, Sort.Direction direction) {
        CriteriaBuilder cb = entityManager.getCriteriaBuilder();
        CriteriaQuery<Task> query = cb.createQuery(Task.class);
        Root<Task> root = query.from(Task.class);
        Predicate predicate = specification.toPredicate(root, query, cb);
        query.select(root).where(predicate).orderBy(orderBy(cb, root, sortField, direction));
        TypedQuery<Task> typedQuery = entityManager.createQuery(query)
                .setFirstResult(Math.toIntExact(pageable.getOffset()))
                .setMaxResults(pageable.getPageSize());
        List<Task> items = typedQuery.getResultList();

        CriteriaQuery<Long> countQuery = cb.createQuery(Long.class);
        Root<Task> countRoot = countQuery.from(Task.class);
        countQuery.select(cb.count(countRoot)).where(specification.toPredicate(countRoot, countQuery, cb));
        long total = entityManager.createQuery(countQuery).getSingleResult();
        return new PageImpl<>(items, pageable, total);
    }

    private List<jakarta.persistence.criteria.Order> orderBy(CriteriaBuilder cb, Root<Task> root, String field, Sort.Direction direction) {
        boolean ascending = direction.isAscending();
        List<jakarta.persistence.criteria.Order> orders = new ArrayList<>();
        if ("dueAt".equals(field)) {
            Expression<Integer> nullRank = cb.<Integer>selectCase().when(cb.isNull(root.get("dueAt")), 1).otherwise(0);
            orders.add(cb.asc(nullRank));
            orders.add(ascending ? cb.asc(root.get("dueAt")) : cb.desc(root.get("dueAt")));
        } else if ("priority".equals(field)) {
            Expression<Integer> rank = cb.<Integer>selectCase()
                    .when(cb.equal(root.get("priority"), TaskPriority.URGENT), 0)
                    .when(cb.equal(root.get("priority"), TaskPriority.HIGH), 1)
                    .when(cb.equal(root.get("priority"), TaskPriority.MEDIUM), 2)
                    .otherwise(3);
            orders.add(ascending ? cb.asc(rank) : cb.desc(rank));
        } else {
            Expression<?> value = "title".equals(field) ? cb.lower(root.get("title")) : root.get(field);
            orders.add(ascending ? cb.asc(value) : cb.desc(value));
        }
        orders.add(cb.asc(root.get("id")));
        return orders;
    }
}
