package com.whereismytime.mapper;

import com.whereismytime.dto.CategoryResponse;
import com.whereismytime.entity.Category;
import org.springframework.stereotype.Component;

@Component
public class CategoryMapper {

    public CategoryResponse toResponse(Category c) {
        return new CategoryResponse(c.getId(), c.getName(), c.getColor(), c.getProductivity(), c.isArchived());
    }
}
