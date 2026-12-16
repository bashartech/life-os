package com.lifeos.backend.tasks;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;

public interface TaskSearchRepository {
    Page<Task> findFiltered(Specification<Task> specification, Pageable pageable, String sortField, Sort.Direction direction);
}
