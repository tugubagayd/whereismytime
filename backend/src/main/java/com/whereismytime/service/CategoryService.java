package com.whereismytime.service;

import com.whereismytime.dto.CategoryRequest;
import com.whereismytime.dto.CategoryResponse;
import com.whereismytime.entity.Category;
import com.whereismytime.entity.Productivity;
import com.whereismytime.entity.User;
import com.whereismytime.exception.BadRequestException;
import com.whereismytime.exception.ConflictException;
import com.whereismytime.exception.ResourceNotFoundException;
import com.whereismytime.mapper.CategoryMapper;
import com.whereismytime.repository.ActivityRepository;
import com.whereismytime.repository.CategoryRepository;
import com.whereismytime.repository.FocusSessionRepository;
import com.whereismytime.repository.PlannedTaskRepository;
import com.whereismytime.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional
public class CategoryService {

    /**
     * Colours follow a validated categorical palette (colour-blind safe adjacent pairs).
     * Starting categories for new users. The productivity flag is only a default; users can change it. */
    private static final List<Category> DEFAULTS = List.of(
            new Category(null, "Work", "#2a78d6", Productivity.PRODUCTIVE),
            new Category(null, "Study", "#eb6834", Productivity.PRODUCTIVE),
            new Category(null, "Coding", "#1baf7a", Productivity.PRODUCTIVE),
            new Category(null, "Exercise", "#eda100", Productivity.NEUTRAL),
            new Category(null, "Social Media", "#e87ba4", Productivity.DISTRACTING),
            new Category(null, "Entertainment", "#008300", Productivity.NEUTRAL),
            new Category(null, "Chores", "#6250d6", Productivity.NEUTRAL),
            new Category(null, "Rest", "#e34948", Productivity.NEUTRAL));

    private final CategoryRepository categoryRepository;
    private final ActivityRepository activityRepository;
    private final UserRepository userRepository;
    private final CategoryMapper mapper;
    private final PlannedTaskRepository taskRepository;
    private final FocusSessionRepository focusRepository;

    public CategoryService(CategoryRepository categoryRepository, ActivityRepository activityRepository,
                           UserRepository userRepository, CategoryMapper mapper,
                           PlannedTaskRepository taskRepository, FocusSessionRepository focusRepository) {
        this.focusRepository = focusRepository;
        this.taskRepository = taskRepository;
        this.categoryRepository = categoryRepository;
        this.activityRepository = activityRepository;
        this.userRepository = userRepository;
        this.mapper = mapper;
    }

    void createDefaults(User user) {
        DEFAULTS.forEach(d -> categoryRepository.save(
                new Category(user, d.getName(), d.getColor(), d.getProductivity())));
    }

    @Transactional(readOnly = true)
    public List<CategoryResponse> list(Long userId) {
        return categoryRepository.findByUserIdOrderByArchivedAscNameAsc(userId).stream()
                .map(mapper::toResponse).toList();
    }

    public CategoryResponse create(Long userId, CategoryRequest request) {
        String name = request.name().trim();
        if (categoryRepository.existsByUserIdAndNameIgnoreCase(userId, name)) {
            throw new ConflictException("A category named '" + name + "' already exists");
        }
        Category category = new Category(userRepository.getReferenceById(userId), name,
                request.color().toLowerCase(), request.productivity());
        category.setArchived(Boolean.TRUE.equals(request.archived()));
        return mapper.toResponse(categoryRepository.save(category));
    }

    public CategoryResponse update(Long userId, Long id, CategoryRequest request) {
        Category category = requireOwned(userId, id);
        String name = request.name().trim();
        if (categoryRepository.existsByUserIdAndNameIgnoreCaseAndIdNot(userId, name, id)) {
            throw new ConflictException("A category named '" + name + "' already exists");
        }
        category.setName(name);
        category.setColor(request.color().toLowerCase());
        category.setProductivity(request.productivity());
        if (request.archived() != null) {
            category.setArchived(request.archived());
        }
        return mapper.toResponse(category);
    }

    public void delete(Long userId, Long id) {
        Category category = requireOwned(userId, id);
        long used = activityRepository.countByCategoryId(id) + taskRepository.countByCategoryId(id)
                + focusRepository.countByCategoryId(id);
        if (used > 0) {
            throw new ConflictException("Category is used by " + used + " activities, planned tasks or focus sessions. Archive it instead.");
        }
        categoryRepository.delete(category);
    }

    @Transactional(readOnly = true)
    public Category requireOwned(Long userId, Long id) {
        return categoryRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Category not found"));
    }

    /** A category that can be assigned to new records: owned by the user and not archived. */
    @Transactional(readOnly = true)
    public Category requireUsable(Long userId, Long id) {
        Category category = requireOwned(userId, id);
        if (category.isArchived()) {
            throw new BadRequestException("Category '" + category.getName() + "' is archived");
        }
        return category;
    }
}
