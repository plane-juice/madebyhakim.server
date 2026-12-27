const pool = require("../../../services/sql");

/**
 * Checks whether a user has a specific album permission
 * Owner is handled outside this function
 */
async function hasPermission(
  userId,
  permission,
  albumId = null,
  groupId = null,
) {
  let query;
  let params;

  if (albumId) {
    query = `
      SELECT 1
      FROM groupphotos.albums a
      JOIN groupphotos.\`groups\` g
        ON g.id = a.group_id
      LEFT JOIN groupphotos.users_linked_to_roles ulr
        ON ulr.user_id = ?
        AND ulr.group_id = g.id
      LEFT JOIN groupphotos.roles r
        ON r.id = ulr.role_id
        AND r.group_id = g.id
      LEFT JOIN groupphotos.roles_linked_to_albums rla
        ON rla.role_id = r.id
        AND rla.album_id = a.id
      WHERE a.id = ?
        AND (? IS NULL OR g.id = ?)
        AND (
          g.owner_id = ?
          OR FIND_IN_SET(?, r.global_permissions)
          OR (
            rla.album_id IS NOT NULL
            AND FIND_IN_SET(?, rla.permissions)
          )
        )
      LIMIT 1
    `;

    params = [
      userId,
      albumId,
      groupId,
      groupId,
      userId,
      permission,
      permission,
    ];
  } else {
    query = `
      SELECT 1
      FROM groupphotos.\`groups\` g
      LEFT JOIN groupphotos.users_linked_to_roles ulr
        ON ulr.user_id = ?
        AND ulr.group_id = g.id
      LEFT JOIN groupphotos.roles r
        ON r.id = ulr.role_id
        AND r.group_id = g.id
      WHERE g.id = ?
        AND (
          g.owner_id = ?
          OR FIND_IN_SET(?, r.global_permissions)
        )
      LIMIT 1
    `;
    params = [userId, groupId, userId, permission];
  }

  const [[row]] = await pool.execute(query, params);

  return !!row;
}
async function canViewAlbum(userId, albumId, groupId = null) {
  const [[row]] = await pool.execute(
    `
        SELECT 1
    FROM groupphotos.albums a
    JOIN groupphotos.\`groups\` g
      ON g.id = a.group_id
    LEFT JOIN groupphotos.roles_linked_to_albums rla
      ON rla.album_id = a.id
    LEFT JOIN groupphotos.users_linked_to_roles ulr
      ON ulr.role_id = rla.role_id
      AND ulr.user_id = ?
      AND ulr.group_id = g.id
    WHERE a.id = ?
      AND (? IS NULL OR g.id = ?)
      AND (
        g.owner_id = ?
        OR ulr.user_id IS NOT NULL
      )
    LIMIT 1
            
        `,
    [userId, albumId, groupId, groupId, userId],
  );

  return !!row;
}

module.exports = {
  hasPermission,
  canViewAlbum,
};
