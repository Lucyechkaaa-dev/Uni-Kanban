package backend.services;

import backend.models.task.Priority;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/**
 * Everything the card form sets; the column and the place are changed by moving the card.
 * title is required. On create a null priority is MEDIUM, on update it keeps the old one.
 * Everything else is taken as it is: null tags = no tags, null assigneeId = nobody, null color = the default
 * background, null dueDate = no date.
 */
public record TaskFields(String title, String description, Priority priority, List<String> tags,
                         LocalDate dueDate, UUID assigneeId, String color) {
}
