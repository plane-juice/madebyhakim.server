-- Initial schema for a single MySQL server with main as the connection default.
-- Run with: mysql -u user -p < database.sql

CREATE DATABASE IF NOT EXISTS `main`
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE IF NOT EXISTS `booklog`
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE IF NOT EXISTS `groupphotos`
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE IF NOT EXISTS `campmarcus`
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `main`.`users` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `email` VARCHAR(255) NOT NULL,
  `password_hash` CHAR(60) NOT NULL,
  `handle` VARCHAR(32) NOT NULL,
  `display_name` VARCHAR(100) NOT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_email` (`email`),
  UNIQUE KEY `uq_users_handle` (`handle`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `main`.`sessions` (
  `token` CHAR(64) NOT NULL,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `last_used` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`token`),
  KEY `idx_sessions_user_id` (`user_id`),
  KEY `idx_sessions_last_used` (`last_used`),
  CONSTRAINT `fk_sessions_user`
    FOREIGN KEY (`user_id`) REFERENCES `main`.`users` (`id`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `booklog`.`libraries` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `owner_id` BIGINT UNSIGNED NOT NULL,
  `name` VARCHAR(255) NOT NULL,
  `password_hash` CHAR(60) NOT NULL,
  `permissions_without_password` VARCHAR(255) NOT NULL DEFAULT '',
  `description` TEXT NULL,
  `created_at` BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_libraries_name` (`name`),
  KEY `idx_libraries_owner_id` (`owner_id`),
  CONSTRAINT `fk_libraries_owner`
    FOREIGN KEY (`owner_id`) REFERENCES `main`.`users` (`id`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `booklog`.`library_sessions` (
  `token` CHAR(64) NOT NULL,
  `library_id` BIGINT UNSIGNED NOT NULL,
  `ip` VARCHAR(45) NOT NULL,
  `last_seen` BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (`token`),
  UNIQUE KEY `uq_library_sessions_library` (`library_id`),
  KEY `idx_library_sessions_last_seen` (`last_seen`),
  CONSTRAINT `fk_library_sessions_library`
    FOREIGN KEY (`library_id`) REFERENCES `booklog`.`libraries` (`id`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `booklog`.`books` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `library_id` BIGINT UNSIGNED NOT NULL,
  `book_id_in_library` VARCHAR(32) NOT NULL,
  `title` VARCHAR(255) NOT NULL,
  `genres` TEXT NULL,
  `authors` TEXT NULL,
  `description` TEXT NULL,
  `available` BOOLEAN NOT NULL DEFAULT TRUE,
  `hasEbook` BOOLEAN NOT NULL DEFAULT FALSE,
  `created_at` BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_books_library_external_id`
    (`library_id`, `book_id_in_library`),
  KEY `idx_books_library` (`library_id`),
  CONSTRAINT `fk_books_library`
    FOREIGN KEY (`library_id`) REFERENCES `booklog`.`libraries` (`id`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `booklog`.`borrow_history` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `book_id_in_library` VARCHAR(32) NOT NULL,
  `library_id` BIGINT UNSIGNED NOT NULL,
  `start` BIGINT UNSIGNED NOT NULL,
  `end` BIGINT UNSIGNED NULL,
  `rating` TINYINT UNSIGNED NULL,
  `review_text` TEXT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_borrow_library_book` (`library_id`, `book_id_in_library`),
  KEY `idx_borrow_open` (`library_id`, `book_id_in_library`, `end`),
  CONSTRAINT `chk_borrow_rating`
    CHECK (`rating` IS NULL OR `rating` BETWEEN 1 AND 5),
  CONSTRAINT `fk_borrow_book`
    FOREIGN KEY (`library_id`, `book_id_in_library`)
    REFERENCES `booklog`.`books` (`library_id`, `book_id_in_library`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `groupphotos`.`groups` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `owner_id` BIGINT UNSIGNED NOT NULL,
  `name` VARCHAR(255) NOT NULL,
  `created_at` BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_groups_owner_id` (`owner_id`),
  CONSTRAINT `fk_groups_owner`
    FOREIGN KEY (`owner_id`) REFERENCES `main`.`users` (`id`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `groupphotos`.`users_linked_to_groups` (
  `user_id` BIGINT UNSIGNED NOT NULL,
  `group_id` BIGINT UNSIGNED NOT NULL,
  `joined_at` BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (`user_id`, `group_id`),
  KEY `idx_group_members_group` (`group_id`),
  CONSTRAINT `fk_group_members_user`
    FOREIGN KEY (`user_id`) REFERENCES `main`.`users` (`id`)
    ON DELETE CASCADE,
  CONSTRAINT `fk_group_members_group`
    FOREIGN KEY (`group_id`) REFERENCES `groupphotos`.`groups` (`id`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `groupphotos`.`roles` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `group_id` BIGINT UNSIGNED NOT NULL,
  `name` VARCHAR(100) NULL,
  `global_permissions` VARCHAR(255) NOT NULL DEFAULT '',
  PRIMARY KEY (`id`),
  KEY `idx_roles_group_id` (`group_id`),
  CONSTRAINT `fk_roles_group`
    FOREIGN KEY (`group_id`) REFERENCES `groupphotos`.`groups` (`id`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `groupphotos`.`users_linked_to_roles` (
  `user_id` BIGINT UNSIGNED NOT NULL,
  `role_id` BIGINT UNSIGNED NOT NULL,
  `group_id` BIGINT UNSIGNED NOT NULL,
  `given_at` BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (`user_id`, `role_id`, `group_id`),
  KEY `idx_user_roles_role` (`role_id`),
  KEY `idx_user_roles_group` (`group_id`),
  CONSTRAINT `fk_user_roles_user`
    FOREIGN KEY (`user_id`) REFERENCES `main`.`users` (`id`)
    ON DELETE CASCADE,
  CONSTRAINT `fk_user_roles_role`
    FOREIGN KEY (`role_id`) REFERENCES `groupphotos`.`roles` (`id`)
    ON DELETE CASCADE,
  CONSTRAINT `fk_user_roles_group`
    FOREIGN KEY (`group_id`) REFERENCES `groupphotos`.`groups` (`id`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `groupphotos`.`albums` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `group_id` BIGINT UNSIGNED NOT NULL,
  `name` VARCHAR(255) NOT NULL,
  `created_at` BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_albums_group_id` (`group_id`),
  CONSTRAINT `fk_albums_group`
    FOREIGN KEY (`group_id`) REFERENCES `groupphotos`.`groups` (`id`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `groupphotos`.`roles_linked_to_albums` (
  `album_id` BIGINT UNSIGNED NOT NULL,
  `role_id` BIGINT UNSIGNED NOT NULL,
  `permissions` VARCHAR(255) NOT NULL DEFAULT '',
  PRIMARY KEY (`album_id`, `role_id`),
  KEY `idx_album_roles_role` (`role_id`),
  CONSTRAINT `fk_album_roles_album`
    FOREIGN KEY (`album_id`) REFERENCES `groupphotos`.`albums` (`id`)
    ON DELETE CASCADE,
  CONSTRAINT `fk_album_roles_role`
    FOREIGN KEY (`role_id`) REFERENCES `groupphotos`.`roles` (`id`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `groupphotos`.`photos` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `album_id` BIGINT UNSIGNED NOT NULL,
  `created_at` BIGINT UNSIGNED NOT NULL,
  `name` VARCHAR(255) NOT NULL,
  `owner_id` BIGINT UNSIGNED NOT NULL,
  `mime` VARCHAR(255) NOT NULL DEFAULT 'application/octet-stream',
  `ext` VARCHAR(32) NOT NULL DEFAULT 'bin',
  PRIMARY KEY (`id`),
  KEY `idx_photos_album_id` (`album_id`, `id`),
  KEY `idx_photos_owner_id` (`owner_id`),
  CONSTRAINT `fk_photos_album`
    FOREIGN KEY (`album_id`) REFERENCES `groupphotos`.`albums` (`id`)
    ON DELETE CASCADE,
  CONSTRAINT `fk_photos_owner`
    FOREIGN KEY (`owner_id`) REFERENCES `main`.`users` (`id`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
