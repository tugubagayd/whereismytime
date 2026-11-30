package com.whereismytime.controller;

import com.whereismytime.dto.SearchResponse;
import com.whereismytime.security.AuthenticatedUser;
import com.whereismytime.service.SearchService;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/search")
public class SearchController {

    private final SearchService service;

    public SearchController(SearchService service) {
        this.service = service;
    }

    /** Up to 5 matching activities, planned tasks and categories (case-insensitive, 2–100 characters). */
    @GetMapping
    public SearchResponse search(@AuthenticationPrincipal AuthenticatedUser user, @RequestParam String q) {
        return service.search(user.id(), q);
    }
}
