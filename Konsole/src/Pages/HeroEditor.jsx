
import React, { useEffect, useState } from "react";
import { API_ORIGIN } from "../lib/apiConfig";

const API_URL = API_ORIGIN;

const getImageUrl = (image) => {
  if (!image) return "";

  if (/^(https?:\/\/|data:|blob:)/i.test(image)) {
    return image;
  }

  return `${API_URL}/${image.replace(/^\/+/, "")}`;
};

// A server error page (HTML) instead of JSON becomes a readable message, not a JSON parse error.
const readJson = async (response) => {
  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch {
    return {
      success: false,
      message: `The server answered with an unexpected response (HTTP ${response.status}).`,
    };
  }
};

const inputClass =
  "w-full rounded-xl border border-white/10 bg-[#0b0f10] px-4 py-3.5 text-sm text-white outline-none transition-all duration-200 placeholder:text-[#697476] hover:border-white/20 focus:border-[#ffd21c] focus:ring-4 focus:ring-[#ffd21c]/10";

const labelClass =
  "mb-2.5 block text-sm font-semibold text-[#e8eeee]";

function SectionHeading({ number, title, description }) {
  return (
    <div className="mb-6 flex items-start gap-3">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#ffd21c]/20 bg-[#ffd21c]/10 text-sm font-bold text-[#ffd21c]">
        {number}
      </div>

      <div>
        <h3 className="text-base font-semibold text-white">{title}</h3>
        <p className="mt-1 text-sm leading-6 text-[#899496]">
          {description}
        </p>
      </div>
    </div>
  );
}

export default function HeroEditor() {
  const [form, setForm] = useState({
    title_line_1: "",
    title_line_2: "",
    title_line_3: "",
    title_line_4: "",
    description: "",
    image: "",
  });

  const [newImage, setNewImage] = useState(null);
  const [preview, setPreview] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  // ================= LOAD HERO DATA =================

  const fetchHero = async () => {
    try {
      const response = await fetch(`${API_URL}/api/hero`, { cache: "no-store" });
      const result = await readJson(response);

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Failed to load hero content"
        );
      }

      const data = result.data || {};

      setForm({
        title_line_1: data.title_line_1 || "",
        title_line_2: data.title_line_2 || "",
        title_line_3: data.title_line_3 || "",
        title_line_4: data.title_line_4 || "",
        description: data.description || "",
        image: data.image || "",
      });

      setPreview(getImageUrl(data.image));
    } catch (error) {
      console.error("Failed to load hero:", error);
      setMessage(error.message || "Failed to load hero content");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHero();
  }, []);

  // Release the previous local preview when it is replaced or the page closes.
  useEffect(() => {
    if (!preview.startsWith("blob:")) return;
    return () => URL.revokeObjectURL(preview);
  }, [preview]);

  // ================= HANDLE INPUTS =================

  const handleChange = (e) => {
    setForm((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  // ================= HANDLE IMAGE =================

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setMessage("Image size must be less than 5MB.");
      e.target.value = "";
      return;
    }

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setMessage("Only JPG, PNG and WEBP images are allowed.");
      e.target.value = "";
      return;
    }

    setNewImage(file);
    setPreview(URL.createObjectURL(file));
    setMessage("");
  };

  // ================= SAVE HERO DATA =================

  const handleSubmit = async (e) => {
    e.preventDefault();

    setSaving(true);
    setMessage("");

    try {
      const formData = new FormData();

      formData.append("title_line_1", form.title_line_1);
      formData.append("title_line_2", form.title_line_2);
      formData.append("title_line_3", form.title_line_3);
      formData.append("title_line_4", form.title_line_4);
      formData.append("description", form.description);

      if (newImage) {
        formData.append("image", newImage);
      }

      // POST, not PUT: PHP reads multipart POST bodies (with the image) natively,
      // while multipart PUT failed on the live cPanel server.
      const response = await fetch(`${API_URL}/api/hero`, {
        method: "POST",
        credentials: "include", // admin session cookie (PUT /api/hero needs admin login)
        body: formData,
      });

      const result = await readJson(response);

      if (response.status === 401) {
        throw new Error("Your admin session has expired. Sign in again, then save.");
      }
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Hero update failed");
      }

      await fetchHero();

      setNewImage(null);
      setMessage("Hero section updated successfully!");
    } catch (error) {
      console.error("Hero update error:", error);
      setMessage(error.message || "Something went wrong while saving");
    } finally {
      setSaving(false);
    }
  };

  // ================= LOADING =================

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-[#0b0f10] px-5">
        <div className="text-center">
          <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-2 border-white/10 border-t-[#ffd21c]" />
          <p className="text-sm font-medium text-[#aeb7b8]">
            Loading hero content...
          </p>
        </div>
      </div>
    );
  }

  // ================= UI =================

  return (
    <main className="min-h-screen bg-[#0b0f10] px-4 py-8 text-white sm:px-6 lg:px-8 lg:py-10">
      <div className="mx-auto max-w-5xl">

        {/* PAGE HEADER */}

        <div className="mb-8 flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#ffd21c]/20 bg-[#ffd21c]/10 px-3 py-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#ffd21c]" />
              <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#ffd21c]">
                Website Management
              </span>
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Hero Section
            </h1>

            <p className="mt-2 max-w-xl text-sm leading-6 text-[#899496]">
              Manage your homepage banner, heading, description and visual
              content from one place.
            </p>
          </div>

          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#ffd21c]/20 bg-[#ffd21c]/10 text-[#ffd21c]">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              className="h-6 w-6"
            >
              <path d="M3 12h4l3-7 4 14 3-7h4" />
              <circle cx="12" cy="12" r="10" />
            </svg>
          </div>
        </div>

        {/* MAIN FORM CARD */}

        <form onSubmit={handleSubmit} className="space-y-6">

          {/* HEADING SECTION */}

          <section className="rounded-2xl border border-white/10 bg-[#12181a] p-5 shadow-xl shadow-black/10 sm:p-7">
            <SectionHeading
              number="01"
              title="Hero Heading"
              description="Customize the four heading lines displayed in your homepage banner."
            />

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              {[
                {
                  name: "title_line_1",
                  label: "Heading Line 1",
                  placeholder: "Every Brand",
                },
                {
                  name: "title_line_2",
                  label: "Heading Line 2",
                  placeholder: "Needs a Sherpa",
                },
                {
                  name: "title_line_3",
                  label: "Heading Line 3",
                  placeholder: "And We Are The One",
                },
                {
                  name: "title_line_4",
                  label: "Heading Line 4",
                  placeholder: "Konsole Group",
                },
              ].map((field, index) => (
                <div key={field.name}>
                  <label htmlFor={field.name} className={labelClass}>
                    <span className="mr-2 text-[#ffd21c]">
                      0{index + 1}
                    </span>
                    {field.label}
                  </label>

                  <input
                    id={field.name}
                    name={field.name}
                    value={form[field.name]}
                    onChange={handleChange}
                    className={inputClass}
                    placeholder={field.placeholder}
                  />
                </div>
              ))}
            </div>

            {/* HEADING PREVIEW */}

            <div className="mt-7 rounded-xl border border-white/10 bg-[#0b0f10] p-5 sm:p-6">
              <div className="mb-4 flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#899496]">
                  Heading Preview
                </span>
                <span className="rounded-md bg-white/5 px-2 py-1 text-[10px] font-medium text-[#899496]">
                  LIVE PREVIEW
                </span>
              </div>

              <div className="space-y-1">
                {[1, 2, 3, 4].map((line) => (
                  <p
                    key={line}
                    className="break-words text-xl font-bold tracking-tight text-white sm:text-2xl"
                  >
                    {form[`title_line_${line}`] || `Heading line ${line}`}
                  </p>
                ))}
              </div>
            </div>
          </section>

          {/* DESCRIPTION SECTION */}

          <section className="rounded-2xl border border-white/10 bg-[#12181a] p-5 shadow-xl shadow-black/10 sm:p-7">
            <SectionHeading
              number="02"
              title="Hero Description"
              description="Update the supporting text displayed below your homepage heading."
            />

            <label htmlFor="description" className={labelClass}>
              Description
            </label>

            <textarea
              id="description"
              name="description"
              value={form.description}
              onChange={handleChange}
              rows={5}
              className={`${inputClass} resize-y leading-7`}
              placeholder="Enter hero description..."
            />

            <div className="mt-2 flex justify-between text-xs text-[#697476]">
              <span>Keep your message clear and engaging.</span>
              <span>{form.description.length} characters</span>
            </div>
          </section>

          {/* IMAGE SECTION */}

          <section className="rounded-2xl border border-white/10 bg-[#12181a] p-5 shadow-xl shadow-black/10 sm:p-7">
            <SectionHeading
              number="03"
              title="Hero Banner Image"
              description="Upload or replace the main visual displayed in your homepage hero section."
            />

            <div className="overflow-hidden rounded-2xl border border-dashed border-white/15 bg-[#0b0f10] p-4 sm:p-5">

              {preview ? (
                <div className="relative mb-5 overflow-hidden rounded-xl border border-white/10 bg-[#12181a]">
                  <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
                    <span className="text-xs font-semibold text-[#d4dada]">
                      Image Preview
                    </span>
                    <span className="rounded-full bg-[#ffd21c]/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#ffd21c]">
                      Preview
                    </span>
                  </div>

                  <img
                    src={preview}
                    alt="Hero banner preview"
                    className="max-h-[360px] w-full object-contain p-3"
                  />
                </div>
              ) : (
                <div className="mb-5 flex min-h-[220px] flex-col items-center justify-center rounded-xl border border-white/10 bg-[#12181a] px-5 text-center">
                  <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#ffd21c]/10 text-[#ffd21c]">
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      className="h-7 w-7"
                    >
                      <rect x="3" y="3" width="18" height="18" rx="3" />
                      <circle cx="8.5" cy="8.5" r="1.5" />
                      <path d="m21 15-5-5L5 21" />
                    </svg>
                  </div>

                  <p className="font-semibold text-white">
                    No banner image uploaded
                  </p>
                  <p className="mt-2 text-sm text-[#899496]">
                    Choose an image to see its preview here.
                  </p>
                </div>
              )}

              <label
                htmlFor="hero-image"
                className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-white/10 bg-[#12181a] px-5 py-6 text-center transition hover:border-[#ffd21c]/40 hover:bg-[#ffd21c]/5"
              >
                <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-[#ffd21c]/10 text-[#ffd21c]">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    className="h-5 w-5"
                  >
                    <path d="M12 16V4m-5 5 5-5 5 5" />
                    <path d="M4 16v4h16v-4" />
                  </svg>
                </div>

                <span className="text-sm font-semibold text-white">
                  {newImage ? "Choose another image" : "Click to upload image"}
                </span>

                <span className="mt-1 text-xs text-[#899496]">
                  JPG, PNG or WEBP · Maximum 5MB
                </span>

                <input
                  id="hero-image"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleImageChange}
                  className="sr-only"
                />
              </label>

              {newImage && (
                <div className="mt-3 flex items-center justify-between gap-3 rounded-lg border border-[#ffd21c]/15 bg-[#ffd21c]/5 px-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[#ffd21c]">
                      {newImage.name}
                    </p>
                    <p className="mt-1 text-[11px] text-[#899496]">
                      {(newImage.size / (1024 * 1024)).toFixed(2)} MB
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setNewImage(null);
                      setPreview(getImageUrl(form.image));
                    }}
                    className="shrink-0 rounded-lg px-3 py-2 text-xs font-semibold text-[#aeb7b8] transition hover:bg-white/5 hover:text-white"
                  >
                    Remove
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* STATUS MESSAGE */}

          {message && (
            <div
              role="status"
              className={`flex items-start gap-3 rounded-xl border p-4 text-sm ${
                message.toLowerCase().includes("success")
                  ? "border-[#ffd21c]/20 bg-[#ffd21c]/10 text-[#ffd21c]"
                  : "border-[#ff6969]/20 bg-[#ff6969]/10 text-[#ff8585]"
              }`}
            >
              <span className="font-bold">
                {message.toLowerCase().includes("success") ? "✓" : "!"}
              </span>
              <p>{message}</p>
            </div>
          )}

          {/* SAVE BUTTON */}

          <div className="flex flex-col-reverse items-stretch justify-between gap-4 rounded-2xl border border-white/10 bg-[#12181a] p-5 sm:flex-row sm:items-center sm:px-7">
            <div>
              <p className="text-sm font-semibold text-white">
                Ready to publish your changes?
              </p>
              <p className="mt-1 text-xs text-[#899496]">
                Save to update your homepage hero section.
              </p>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#ffd21c] px-6 py-3.5 text-sm font-bold text-[#111516] shadow-lg shadow-[#ffd21c]/10 transition duration-200 hover:-translate-y-0.5 hover:bg-[#ffe066] hover:shadow-[#ffd21c]/20 focus:outline-none focus:ring-4 focus:ring-[#ffd21c]/20 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
            >
              {saving ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#111516]/30 border-t-[#111516]" />
                  Saving Changes...
                </>
              ) : (
                <>
                  Save Hero Changes
                  <span aria-hidden="true">→</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
