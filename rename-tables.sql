-- Run only if tables were created with the earlier prefixed names.
-- This is safe to rerun. If both old and new names exist, it stops rather
-- than risking overwriting or ignoring data.
-- mysql -u user -p < rename-tables.sql

CREATE DATABASE IF NOT EXISTS `main`;
CREATE DATABASE IF NOT EXISTS `booklog`;
CREATE DATABASE IF NOT EXISTS `groupphotos`;

DELIMITER //

DROP PROCEDURE IF EXISTS `_rename_if_present`//

CREATE PROCEDURE `_rename_if_present`(
  IN p_old_schema VARCHAR(64),
  IN p_old_table VARCHAR(64),
  IN p_new_schema VARCHAR(64),
  IN p_new_table VARCHAR(64)
)
BEGIN
  DECLARE old_exists INT DEFAULT 0;
  DECLARE new_exists INT DEFAULT 0;

  SELECT COUNT(*) INTO old_exists
  FROM information_schema.tables
  WHERE table_schema = p_old_schema AND table_name = p_old_table;

  SELECT COUNT(*) INTO new_exists
  FROM information_schema.tables
  WHERE table_schema = p_new_schema AND table_name = p_new_table;

  IF old_exists > 0 AND new_exists > 0 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Both old and new table names exist; merge data manually before renaming';
  ELSEIF old_exists > 0 THEN
    SET @rename_sql = CONCAT(
      'RENAME TABLE `', REPLACE(p_old_schema, '`', '``'), '`.`',
      REPLACE(p_old_table, '`', '``'), '` TO `',
      REPLACE(p_new_schema, '`', '``'), '`.`',
      REPLACE(p_new_table, '`', '``'), '`'
    );
    PREPARE rename_statement FROM @rename_sql;
    EXECUTE rename_statement;
    DEALLOCATE PREPARE rename_statement;
  END IF;
END//

DROP PROCEDURE IF EXISTS `_add_column_if_missing`//

CREATE PROCEDURE `_add_column_if_missing`(
  IN p_schema VARCHAR(64),
  IN p_table VARCHAR(64),
  IN p_column VARCHAR(64),
  IN p_definition VARCHAR(255)
)
BEGIN
  DECLARE table_exists INT DEFAULT 0;
  DECLARE column_exists INT DEFAULT 0;

  SELECT COUNT(*) INTO table_exists
  FROM information_schema.tables
  WHERE table_schema = p_schema AND table_name = p_table;

  SELECT COUNT(*) INTO column_exists
  FROM information_schema.columns
  WHERE table_schema = p_schema
    AND table_name = p_table
    AND column_name = p_column;

  IF table_exists > 0 AND column_exists = 0 THEN
    SET @alter_sql = CONCAT(
      'ALTER TABLE `', REPLACE(p_schema, '`', '``'), '`.`',
      REPLACE(p_table, '`', '``'), '` ADD COLUMN `',
      REPLACE(p_column, '`', '``'), '` ', p_definition
    );
    PREPARE alter_statement FROM @alter_sql;
    EXECUTE alter_statement;
    DEALLOCATE PREPARE alter_statement;
  END IF;
END//

DELIMITER ;

-- Earlier schema had all application tables under main.
CALL `_rename_if_present`('main', 'api_users', 'main', 'users');
CALL `_rename_if_present`('main', 'api_sessions', 'main', 'sessions');

CALL `_rename_if_present`('main', 'booklog_libraries', 'booklog', 'libraries');
CALL `_rename_if_present`('main', 'booklog_library_sessions', 'booklog', 'library_sessions');
CALL `_rename_if_present`('main', 'booklog_books', 'booklog', 'books');
CALL `_rename_if_present`('main', 'booklog_borrow_history', 'booklog', 'borrow_history');

CALL `_rename_if_present`('main', 'photos_groups', 'groupphotos', 'groups');
CALL `_rename_if_present`('main', 'photos_users_linked_to_groups', 'groupphotos', 'users_linked_to_groups');
CALL `_rename_if_present`('main', 'photos_roles', 'groupphotos', 'roles');
CALL `_rename_if_present`('main', 'photos_users_linked_to_roles', 'groupphotos', 'users_linked_to_roles');
CALL `_rename_if_present`('main', 'photos_albums', 'groupphotos', 'albums');
CALL `_rename_if_present`('main', 'photos_roles_linked_to_albums', 'groupphotos', 'roles_linked_to_albums');
CALL `_rename_if_present`('main', 'photos_photos', 'groupphotos', 'photos');

-- Also handle the intermediate layout with prefixed names in each app database.
CALL `_rename_if_present`('booklog', 'booklog_libraries', 'booklog', 'libraries');
CALL `_rename_if_present`('booklog', 'booklog_library_sessions', 'booklog', 'library_sessions');
CALL `_rename_if_present`('booklog', 'booklog_books', 'booklog', 'books');
CALL `_rename_if_present`('booklog', 'booklog_borrow_history', 'booklog', 'borrow_history');

CALL `_rename_if_present`('groupphotos', 'photos_groups', 'groupphotos', 'groups');
CALL `_rename_if_present`('groupphotos', 'photos_users_linked_to_groups', 'groupphotos', 'users_linked_to_groups');
CALL `_rename_if_present`('groupphotos', 'photos_roles', 'groupphotos', 'roles');
CALL `_rename_if_present`('groupphotos', 'photos_users_linked_to_roles', 'groupphotos', 'users_linked_to_roles');
CALL `_rename_if_present`('groupphotos', 'photos_albums', 'groupphotos', 'albums');
CALL `_rename_if_present`('groupphotos', 'photos_roles_linked_to_albums', 'groupphotos', 'roles_linked_to_albums');
CALL `_rename_if_present`('groupphotos', 'photos_photos', 'groupphotos', 'photos');

CALL `_add_column_if_missing`('booklog', 'borrow_history', 'review_text', 'TEXT NULL');

DROP PROCEDURE `_add_column_if_missing`;
DROP PROCEDURE `_rename_if_present`;
