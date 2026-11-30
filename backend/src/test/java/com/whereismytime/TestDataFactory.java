package com.whereismytime;

import com.whereismytime.entity.Category;
import com.whereismytime.entity.Productivity;
import com.whereismytime.entity.User;

public final class TestDataFactory {

    private TestDataFactory() {
    }

    public static User user(long id, String timezone) {
        User user = new User();
        user.setId(id);
        user.setEmail("user" + id + "@example.com");
        user.setDisplayName("User " + id);
        user.setPasswordHash("hash");
        user.setTimezone(timezone);
        return user;
    }

    public static Category category(long id, User user, String name, Productivity productivity) {
        Category category = new Category(user, name, "#123456", productivity);
        category.setId(id);
        return category;
    }
}
