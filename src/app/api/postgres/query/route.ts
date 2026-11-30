import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/postgres";

const definitions: Record<string, { sql: string; filters: Record<string, string> }> = {
  profiles: { sql: `SELECT p.id_pengguna AS id, p.nama_lengkap AS full_name, p.email, CASE WHEN a.id_pengguna IS NOT NULL THEN 'expert' WHEN pi.id_pengguna IS NOT NULL THEN 'owner' ELSE 'user' END AS user_type FROM Pengguna p LEFT JOIN Ahli a ON a.id_pengguna=p.id_pengguna LEFT JOIN Pemilik_Ikan pi ON pi.id_pengguna=p.id_pengguna`, filters: { id: "p.id_pengguna", email: "p.email" } },
  expert_profiles: { sql: `SELECT a.id_pengguna AS user_id, p.nama_lengkap AS full_name, a.spesialisasi AS specialty, a.pendidikan AS education, a.pengalaman AS experience, a.tarif_konsultasi AS consultation_fee, a.status_verifikasi AS verification_status, (a.status_verifikasi='Terverifikasi') AS is_verified, true AS accepting_consultations FROM Ahli a JOIN Pengguna p ON p.id_pengguna=a.id_pengguna`, filters: { user_id: "a.id_pengguna" } },
  fish_tanks: { sql: `SELECT w.id_wadah AS id, w.id_pengguna AS owner_id, w.nama_wadah AS name, w.jenis_wadah AS type FROM Wadah w`, filters: { id: "w.id_wadah", owner_id: "w.id_pengguna" } },
  consultations: { sql: `SELECT k.id_konsultasi AS id, w.id_pengguna AS user_id, ka.id_pengguna_ahli AS expert_user_id, k.id_ikan AS fish_id, k.tanggal_konsultasi AS created_at, k.tanggal_konsultasi AS scheduled_for, CASE WHEN k.status_konsultasi='Selesai' THEN 'completed' WHEN k.status_konsultasi='Berlangsung' THEN 'active' ELSE 'scheduled' END AS status, '' AS complaint FROM Konsultasi k JOIN Ikan i ON i.id_ikan=k.id_ikan JOIN Wadah w ON w.id_wadah=i.id_wadah LEFT JOIN Konsultasi_Ahli ka ON ka.id_konsultasi=k.id_konsultasi`, filters: { id: "k.id_konsultasi", user_id: "w.id_pengguna", expert_user_id: "ka.id_pengguna_ahli" } },
  payments: { sql: `SELECT p.id_pembayaran AS id, p.id_konsultasi AS consultation_id, p.jumlah_pembayaran AS amount, p.status_pembayaran AS status, p.metode_pembayaran AS payment_method, p.tanggal_pembayaran AS created_at, p.id_pembayaran AS invoice_number FROM Pembayaran p`, filters: { id: "p.id_pembayaran", consultation_id: "p.id_konsultasi" } },
  consultation_messages: { sql: `SELECT p.id_pesan AS id, p.id_konsultasi AS consultation_id, p.pengirim AS sender_role, p.isi_pesan AS body, p.waktu_kirim AS created_at, p.lampiran AS image_name FROM Pesan p`, filters: { consultation_id: "p.id_konsultasi" } },
};

export async function POST(request: NextRequest) {
  const body = await request.json();
  const definition = definitions[body.table];
  if (!definition) return NextResponse.json({ data: [], error: null });
  if (body.action !== "select") return NextResponse.json({ data: [], error: { message: "Operasi ini belum tersedia pada struktur SQL yang diberikan." } });
  try {
    const values: unknown[] = [];
    const clauses: string[] = [];
    for (const [key, value] of Object.entries(body.filters || {})) {
      const column = definition.filters[key];
      if (!column || key === "or" || typeof value === "object") continue;
      values.push(value); clauses.push(`${column}=$${values.length}`);
    }
    const order = body.order?.column && definition.filters[body.order.column] ? ` ORDER BY ${definition.filters[body.order.column]} ${body.order.ascending === false ? "DESC" : "ASC"}` : "";
    values.push(Math.min(Number(body.limit || 100), 500));
    const result = await query(`${definition.sql}${clauses.length ? ` WHERE ${clauses.join(" AND ")}` : ""}${order} LIMIT $${values.length}`, values);
    const data = (body.single === true || body.single === "maybe") ? (result.rows[0] || null) : result.rows;
    return NextResponse.json({ data, error: null });
  } catch (error) { return NextResponse.json({ data: [], error: { message: error instanceof Error ? error.message : "Query PostgreSQL gagal." } }); }
}
