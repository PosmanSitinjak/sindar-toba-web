import { NextRequest, NextResponse } from "next/server";
import {
  getSupabaseServerClient,
  isMissingTableError,
  requireAdminRequest,
} from "@/lib/supabaseAdmin";

export async function GET(req: NextRequest) {
  const auth = await requireAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }

  const supabaseServer = getSupabaseServerClient();
  if (!supabaseServer) {
    return NextResponse.json({ ok: true, logs: [], expenses: [], tickets: [] });
  }

  try {
    const resource = req.nextUrl.searchParams.get("resource") || "all";
    let logs: any[] = [];
    let expenses: any[] = [];
    let tickets: any[] = [];

    if (resource === "all" || resource === "tickets") {
      const { data: ticketRows, error: ticketErr } = await supabaseServer
        .from("tickets")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(300);

      if (!ticketErr && Array.isArray(ticketRows)) {
        tickets = ticketRows;
      }
    }

    if (resource === "all" || resource === "logs") {
      const { data: logRows, error: logErr } = await supabaseServer
        .from("admin_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);

      if (!logErr && Array.isArray(logRows)) {
        logs = logRows.map((r: any) => ({
          id: String(r.id),
          staffName: r.staff_name || "Admin SINDAR TOBA",
          action: r.action || "Aksi Operasional",
          target: r.target || "-",
          createdAt: r.created_at || new Date().toISOString(),
        }));
      }
    }

    if (resource === "all" || resource === "expenses") {
      const { data: expRows, error: expErr } = await supabaseServer
        .from("expenses")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200);

      if (!expErr && Array.isArray(expRows)) {
        expenses = expRows.map((r: any) => ({
          id: String(r.id),
          date: r.date || "-",
          category: r.category || "Lainnya",
          description: r.description || "-",
          amount: Number(r.amount) || 0,
          proofRef: r.proof_ref || "-",
          createdAt: r.created_at || new Date().toISOString(),
        }));
      }
    }

    return NextResponse.json({ ok: true, logs, expenses, tickets });
  } catch (err) {
    console.error("Admin GET operations error:", err);
    return NextResponse.json({ ok: false, logs: [], expenses: [] }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }

  const supabaseServer = getSupabaseServerClient();
  if (!supabaseServer) {
    return NextResponse.json(
      { ok: false, error: "Supabase server client belum terkonfigurasi." },
      { status: 503 }
    );
  }

  try {
    const body = await req.json();
    const op = String(body?.op || "");

    if (op === "ticket_status") {
      const bookingCode = String(body.bookingCode || "");
      const status = String(body.status || "");
      if (!bookingCode || !status) {
        return NextResponse.json(
          { ok: false, error: "bookingCode dan status wajib diisi." },
          { status: 400 }
        );
      }

      const { data: updatedRows, error } = await supabaseServer
        .from("tickets")
        .update({ status })
        .ilike("booking_code", bookingCode.trim())
        .select("booking_code");

      if (error) {
        return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
      }
      if (!updatedRows || updatedRows.length === 0) {
        return NextResponse.json(
          { ok: false, error: `Tiket ${bookingCode} tidak ditemukan di database.` },
          { status: 404 }
        );
      }
      return NextResponse.json({ ok: true });
    }

    if (op === "withdrawal_status") {
      const { withdrawId, mitraCode, status } = body;
      if (!withdrawId || !status) {
        return NextResponse.json(
          { ok: false, error: "withdrawId dan status wajib diisi." },
          { status: 400 }
        );
      }

      const { error } = await supabaseServer
        .from("withdrawals")
        .update({ status, updated_at: new Date().toISOString() })
        .eq("id", withdrawId);

      if (error && isMissingTableError(error)) {
        await supabaseServer.from("reviews").insert({
          destination_id: null,
          author_name: "Admin SINDAR TOBA",
          rating: 5,
          date: new Date().toISOString().split("T")[0],
          comment: JSON.stringify({
            __mitra_withdraw_status__: true,
            withdrawId,
            mitraCode,
            status,
            updatedAt: new Date().toISOString(),
          }),
        });
      } else if (error) {
        return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
      }
      return NextResponse.json({ ok: true });
    }

    if (op === "referral_withdrawal_status") {
      const { withdrawId, status } = body;
      if (!withdrawId || !status) {
        return NextResponse.json(
          { ok: false, error: "withdrawId dan status wajib diisi." },
          { status: 400 }
        );
      }

      const { error } = await supabaseServer.from("reviews").insert({
        destination_id: null,
        author_name: "Admin SINDAR TOBA",
        rating: 5,
        date: new Date().toISOString().split("T")[0],
        comment: JSON.stringify({
          __referral_withdraw_status__: true,
          withdrawId,
          status,
          updatedAt: new Date().toISOString(),
        }),
      });
      if (error) {
        return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
      }
      return NextResponse.json({ ok: true });
    }

    if (op === "expense_add") {
      const exp = body.expense;
      if (!exp?.id || !exp?.description) {
        return NextResponse.json(
          { ok: false, error: "Data pengeluaran tidak lengkap." },
          { status: 400 }
        );
      }

      const { error } = await supabaseServer.from("expenses").insert({
        id: exp.id,
        date: exp.date,
        category: exp.category || "Lainnya",
        description: exp.description,
        amount: Number(exp.amount) || 0,
        proof_ref: exp.proofRef || "-",
        created_at: exp.createdAt || new Date().toISOString(),
      });

      if (error && isMissingTableError(error)) {
        await supabaseServer.from("reviews").insert({
          destination_id: null,
          author_name: "Admin SINDAR TOBA",
          rating: 5,
          date: exp.date,
          comment: JSON.stringify({ __expense__: true, ...exp }),
        });
      } else if (error) {
        return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
      }
      return NextResponse.json({ ok: true });
    }

    if (op === "expense_delete") {
      const targetId = String(body.id || "");
      if (!targetId) {
        return NextResponse.json({ ok: false, error: "ID wajib diisi." }, { status: 400 });
      }

      const { error } = await supabaseServer
        .from("expenses")
        .delete()
        .eq("id", targetId);

      if (error && isMissingTableError(error)) {
        await supabaseServer.from("reviews").insert({
          destination_id: null,
          author_name: "Admin SINDAR TOBA",
          rating: 5,
          date: new Date().toISOString().split("T")[0],
          comment: JSON.stringify({ __expense_delete__: true, targetId }),
        });
      } else if (error) {
        return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
      }
      return NextResponse.json({ ok: true });
    }

    if (op === "weather_alert") {
      const state = {
        active: Boolean(body.active),
        message: String(body.message || ""),
        updatedBy: auth.session.name || String(body.updatedBy || "Admin SINDAR TOBA"),
        updatedAt: new Date().toISOString(),
      };

      const { error } = await supabaseServer.from("app_settings").upsert(
        {
          key: "weather_alert",
          value: state,
          updated_by: state.updatedBy,
          updated_at: state.updatedAt,
        },
        { onConflict: "key" }
      );

      if (error && isMissingTableError(error)) {
        await supabaseServer.from("reviews").insert({
          destination_id: null,
          author_name: state.updatedBy,
          rating: 5,
          date: new Date().toISOString().split("T")[0],
          comment: JSON.stringify({ __weather_alert__: true, ...state }),
        });
      } else if (error) {
        return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
      }
      return NextResponse.json({ ok: true });
    }

    if (op === "audit_log") {
      const entry = body.entry || {};
      const logId = String(entry.id || `ACT-${Date.now().toString().slice(-6)}`);
      const staff = auth.session.name || String(entry.staffName || "Admin SINDAR TOBA");
      const action = String(entry.action || "Aksi Operasional");
      const target = String(entry.target || "-");
      const createdAt = String(entry.createdAt || new Date().toISOString());

      const { error } = await supabaseServer.from("admin_logs").insert({
        id: logId,
        staff_name: staff,
        action,
        target,
        created_at: createdAt,
      });

      if (error && isMissingTableError(error)) {
        await supabaseServer.from("reviews").insert({
          destination_id: null,
          author_name: staff,
          rating: 5,
          date: new Date().toISOString().split("T")[0],
          comment: JSON.stringify({
            __admin_activity__: true,
            id: logId,
            staffName: staff,
            action,
            target,
            createdAt,
          }),
        });
      } else if (error) {
        return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
      }
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ ok: false, error: "Operasi tidak dikenali." }, { status: 400 });
  } catch (err) {
    console.error("Admin operations API error:", err);
    return NextResponse.json(
      { ok: false, error: "Gagal memproses operasi admin di server." },
      { status: 500 }
    );
  }
}
