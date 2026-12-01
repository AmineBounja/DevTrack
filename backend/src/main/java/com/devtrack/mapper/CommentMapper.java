package com.devtrack.mapper;

import com.devtrack.dto.comment.CommentResponse;
import com.devtrack.entity.Comment;

public final class CommentMapper {

    private CommentMapper() {
    }

    public static CommentResponse toResponse(Comment comment) {
        return new CommentResponse(
                comment.getId(),
                comment.getContent(),
                UserMapper.toSummary(comment.getAuthor()),
                comment.getTask().getId(),
                comment.getCreatedAt());
    }
}
