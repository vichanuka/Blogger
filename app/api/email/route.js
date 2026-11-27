import { ConnectDB } from "@/lib/config/db";
import EmailModel, { SUBSCRIBER_STATUSES } from "@/lib/models/EmailModel";
import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { verifyAdminSession, unauthorizedResponse } from "@/lib/auth/guard";
import { getClientIp, registerAttempt } from "@/lib/auth/rateLimit";
import { isValidEmail, normalizeEmail } from "@/lib/validation";
import { subscribe } from "@/lib/newsletter";

// Sign-ups allowed per IP address in the window below.
const SUBSCRIBE_LIMIT = { max: 5, windowMs: 60 * 60 * 1000 };

function serverError(context, error) {
    console.error(`${context} error:`, error);
    return NextResponse.json(
        { success: false, message: "Something went wrong. Please try again." },
        { status: 500 }
    );
}

function escapeRegex(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** A CSV cell: quoted, with quotes doubled, and guarded against spreadsheet formula injection. */
function csvCell(value) {
    let text = value == null ? "" : String(value);
    if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
    return `"${text.replace(/"/g, '""')}"`;
}

// Public endpoint: a reader subscribes. Double opt-in: this only sends a confirmation email;
// the address receives the newsletter after the link in it is clicked.
export async function POST(request) {
    try {
        let formData;
        try {
            formData = await request.formData();
        } catch {
            return NextResponse.json({ success: false, message: "Invalid form data" }, { status: 400 });
        }

        const email = normalizeEmail(formData.get('email'));
        if (!isValidEmail(email)) {
            return NextResponse.json(
                { success: false, message: "Please enter a valid email address" },
                { status: 400 }
            );
        }

        await ConnectDB();
        // Every sign-up sends an email, so limit how often one IP can trigger them.
        const limit = await registerAttempt(`subscribe:${getClientIp(request)}`, SUBSCRIBE_LIMIT);
        if (!limit.allowed) {
            return NextResponse.json(
                { success: false, message: "Too many sign-up attempts. Please try again later." },
                { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
            );
        }

        const { message } = await subscribe(email);
        return NextResponse.json({ success: true, message });
    } catch (error) {
        return serverError("POST /api/email", error);
    }
}

// Protected endpoint: subscriber list (Admin only)
//   GET /api/email                     { emails, counts: { pending, confirmed, unsubscribed, total } }
//   GET /api/email?q=gmail             only addresses containing "gmail"
//   GET /api/email?status=confirmed    only one status
//   GET /api/email?format=csv          download the (filtered) list as a CSV file
export async function GET(request) {
    const admin = await verifyAdminSession(request);
    if (!admin) {
        return unauthorizedResponse("Admin authentication required to view subscribers");
    }

    try {
        const params = request.nextUrl.searchParams;
        const q = (params.get('q') || '').trim().toLowerCase().slice(0, 100);
        const status = params.get('status');

        const filter = {};
        if (q) filter.email = { $regex: escapeRegex(q) };
        if (status) {
            if (!SUBSCRIBER_STATUSES.includes(status)) {
                return NextResponse.json({ success: false, message: "Unknown status" }, { status: 400 });
            }
            filter.status = status;
        }

        await ConnectDB();
        const [emails, grouped] = await Promise.all([
            EmailModel.find(filter, { email: 1, status: 1, date: 1, confirmedAt: 1, unsubscribedAt: 1 })
                .sort({ date: -1 })
                .lean(),
            EmailModel.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
        ]);

        if (params.get('format') === 'csv') {
            const rows = [
                ["email", "status", "subscribed_at", "confirmed_at", "unsubscribed_at"],
                ...emails.map((e) => [
                    e.email,
                    e.status,
                    e.date?.toISOString(),
                    e.confirmedAt?.toISOString(),
                    e.unsubscribedAt?.toISOString(),
                ]),
            ];
            const csv = rows.map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
            const day = new Date().toISOString().slice(0, 10);
            return new Response(csv, {
                headers: {
                    "Content-Type": "text/csv; charset=utf-8",
                    "Content-Disposition": `attachment; filename="subscribers-${day}.csv"`,
                    "Cache-Control": "no-store",
                },
            });
        }

        const counts = { pending: 0, confirmed: 0, unsubscribed: 0, total: 0 };
        for (const { _id, count } of grouped) {
            if (_id in counts) counts[_id] = count;
            counts.total += count;
        }
        return NextResponse.json({ emails, counts });
    } catch (error) {
        return serverError("GET /api/email", error);
    }
}

// Protected endpoint: delete subscriber (Admin only)
export async function DELETE(request) {
    const admin = await verifyAdminSession(request);
    if (!admin) {
        return unauthorizedResponse("Admin authentication required to delete subscriptions");
    }

    try {
        const id = request.nextUrl.searchParams.get('id');
        if (!id || !mongoose.isValidObjectId(id)) {
            return NextResponse.json({ success: false, message: "A valid email ID is required" }, { status: 400 });
        }

        await ConnectDB();
        const deletedEmail = await EmailModel.findByIdAndDelete(id);
        if (!deletedEmail) {
            return NextResponse.json({ success: false, message: "Email subscription not found" }, { status: 404 });
        }

        return NextResponse.json({ success: true, message: "Email deleted" });
    } catch (error) {
        return serverError("DELETE /api/email", error);
    }
}
