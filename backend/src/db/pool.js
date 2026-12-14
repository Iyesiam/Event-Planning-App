import mysql from "mysql2/promise";
import { env } from "../config/env.js";

export const pool = mysql.createPool({
  host: env.db.host,
  port: env.db.port,
  user: env.db.user,
  password: env.db.password,
  database: env.db.name,
  waitForConnections: true,
  connectionLimit: 10,
  connectTimeout: 10000,
  timezone: "Z",
});

// Everything is stored and compared in UTC
pool.pool.on("connection", (connection) => {
  connection.query("SET time_zone = '+00:00'");
});

export async function pingDb() {
  const [rows] = await pool.query("SELECT 1 AS ok");
  return rows?.[0]?.ok === 1;
}

/** Run fn(connection) inside one transaction; rolls back if it throws. */
export async function withTransaction(fn) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await fn(connection);
    await connection.commit();
    return result;
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

/**
 * One page of a filtered list plus the total, in the shape every list endpoint
 * returns: { rows, total, page, limit, pages }. `orderSql` must come from a
 * fixed list, never from request text.
 */
export async function pagedQuery({ select, from, where, params, orderSql, page, limit }) {
  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total ${from} ${whereSql}`, params);
  // pool.query, not execute: LIMIT/OFFSET placeholders are unreliable in prepared statements
  const [rows] = await pool.query(`${select} ${from} ${whereSql} ORDER BY ${orderSql} LIMIT ? OFFSET ?`, [
    ...params,
    limit,
    (page - 1) * limit,
  ]);
  return { rows, total: Number(total), page, limit, pages: Math.ceil(total / limit) };
}

/** "?, ?, ?" for an IN (...) list. */
export function placeholders(values) {
  return values.map(() => "?").join(", ");
}
