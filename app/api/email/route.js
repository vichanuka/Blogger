import { ConnectDB } from "@/lib/config/db";
import EmailModel from "@/lib/models/EmailModel";
import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { verifyAdminSession, unauthorizedResponse } from "@/lib/auth/guard";
import { isValidEmail, normalizeEmail } from "@/lib/validation";

function serverError(context, error) {
    console.error(`${context} error:`, error);
    return NextResponse.json(
        { success: false, message: "Something went wrong. Please try again." },
        { status: 500 }
    );
}

// Public endpoint: readers subscribing to newsletter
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
        try {
            await EmailModel.create({ email });
        } catch (error) {
            // Unique index violation: already subscribed (also safe against double-clicks).
            if (error.code === 11000) {
                return NextResponse.json(
                    { success: false, message: "This email is already subscribed" },
                    { status: 409 }
                );
            }
            throw error;
        }

        return NextResponse.json({ success: true, message: "Subscribed successfully" });
    } catch (error) {
        return serverError("POST /api/email", error);
    }
}

// Protected endpoint: view subscriber list (Admin only)
export async function GET(request) {
    const admin = await verifyAdminSession(request);
    if (!admin) {
        return unauthorizedResponse("Admin authentication required to view subscribers");
    }

    try {
        await ConnectDB();
        const emails = await EmailModel.find({}).sort({ date: -1 });
        return NextResponse.json({ emails });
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
