
import React, { useState, useEffect } from "react";

import {
  Upload,
  BookOpen,
  Plus,
  Search,
  Pencil,
  Trash2,
  LogOut,
  Image as ImageIcon,
  Save,
  Send,
  Link,
} from "lucide-react";

import { useNavigate } from "react-router-dom";
import { authApi, blogApi } from "../lib/api";
import { API_ORIGIN } from "../lib/apiConfig";

const API_BASE = API_ORIGIN;

// ================= DATE HELPERS =================

const getTodayDate = () => {
  const today = new Date();

  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const formatDateForInput = (dateValue) => {
  if (!dateValue) return getTodayDate();

  const value = String(dateValue);

  if (/^\d{4}-\d{2}-\d{2}/.test(value)) {
    return value.substring(0, 10);
  }

  const parsedDate = new Date(value);

  if (Number.isNaN(parsedDate.getTime())) {
    return getTodayDate();
  }

  const year = parsedDate.getFullYear();
  const month = String(parsedDate.getMonth() + 1).padStart(2, "0");
  const day = String(parsedDate.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const formatDateForDisplay = (dateValue) => {
  if (!dateValue) return "—";

  const date = formatDateForInput(dateValue);

  const [year, month, day] = date.split("-").map(Number);

  const parsedDate = new Date(year, month - 1, day);

  return parsedDate.toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
};

// ================= IMAGE URL =================

const imageUrl = (src) => {
  if (!src) return "";

  if (/^(https?:|data:|blob:)/.test(src)) {
    return src;
  }

  return `${API_BASE}${src.startsWith("/") ? "" : "/"}${src}`;
};

// ================= EMPTY ARTICLE =================

const emptyArticle = {
  id: null,
  slug: "",
  category: "",
  author: "",
  date: getTodayDate(),
  title: "",
  image: "",
  description: "",
  content: "",
  status: "draft",
};

// ================= DATABASE TO FORM DATA =================

const toView = (blog) => ({
  ...blog,

  id: blog.id ?? null,
  title: blog.title || "",
  slug: blog.slug || "",
  category: blog.category || "",
  author: blog.author || "",

  description: blog.description || blog.excerpt || "",
  image: blog.image || blog.cover_image || "",

  date: formatDateForInput(
    blog.publication_date ||
      blog.published_at ||
      blog.created_at
  ),

  content: blog.content || "",
  status: blog.status || "draft",
});

// ================= ADMIN BLOG =================

export default function AdminBlog() {
  const navigate = useNavigate();

  const [blogs, setBlogs] = useState([]);
  const [form, setForm] = useState({ ...emptyArticle });
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState(null);

  // ================= LOGOUT =================

  const handleLogout = async () => {
    if (!window.confirm("Are you sure you want to log out?")) {
      return;
    }

    try {
      await authApi.logout();
    } catch (err) {
      console.error("Logout failed:", err);
    } finally {
      navigate("/admin", { replace: true });
    }
  };

  // ================= LOAD BLOGS =================

  const loadBlogs = async () => {
    try {
      const res = await blogApi.adminList({ limit: 50 });

      const blogData = Array.isArray(res.data)
        ? res.data
        : [];

      setBlogs(blogData.map(toView));
    } catch (err) {
      console.error("Failed to load blogs:", err);
      alert(err.message || "Unable to load blogs.");
    }
  };

  useEffect(() => {
    loadBlogs();
  }, []);

  // ================= UPDATE FORM FIELD =================

  const updateField = (field, value) => {
    setForm((prev) => {
      const updated = {
        ...prev,
        [field]: value,
      };

      if (field === "title" && editingId === null) {
        updated.slug = value
          .toLowerCase()
          .trim()
          .replace(/['’]/g, "")
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "");
      }

      return updated;
    });
  };

  // ================= RESET FORM =================

  const resetForm = () => {
    setForm({
      ...emptyArticle,
      date: getTodayDate(),
    });

    setEditingId(null);
  };

  // ================= CREATE / UPDATE BLOG =================

  const handleSubmit = async (status) => {
    if (!form.title.trim()) {
      alert("Please enter a blog title.");
      return;
    }

    if (!form.category.trim()) {
      alert("Please enter a blog category.");
      return;
    }

    if (!form.date) {
      alert("Please select a publication date.");
      return;
    }

    if (!form.content.trim()) {
      alert("Please enter blog content.");
      return;
    }

    const payload = {
      title: form.title.trim(),
      slug:
        form.slug ||
        form.title
          .toLowerCase()
          .trim()
          .replace(/['’]/g, "")
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, ""),

      category: form.category.trim(),
      author: form.author.trim(),

      publication_date: form.date,

      description: form.description,
      content: form.content,
      image: form.image,

      status,
    };

    try {
      if (editingId !== null) {
        await blogApi.update(editingId, payload);
        alert("Blog updated successfully!");
      } else {
        await blogApi.create(payload);
        alert(
          status === "published"
            ? "Blog published successfully!"
            : "Blog saved as draft successfully!"
        );
      }

      await loadBlogs();
      resetForm();
    } catch (err) {
      console.error("Blog submission failed:", err);

      const details = err.fields
        ? "\n" + Object.values(err.fields).join("\n")
        : "";

      alert((err.message || "Unable to save blog.") + details);
    }
  };

  // ================= EDIT BLOG =================

  const handleEdit = async (blog) => {
    try {
      const res = await blogApi.adminGet(blog.id);

      setForm({
        ...emptyArticle,
        ...toView(res.data),
      });

      setEditingId(blog.id);

      document
        .getElementById("create-article")
        ?.scrollIntoView({
          behavior: "smooth",
        });
    } catch (err) {
      alert(err.message || "Unable to load blog details.");
    }
  };

  // ================= DELETE BLOG =================

  const handleDelete = async (id) => {
    if (
      !window.confirm(
        "Are you sure you want to delete this article?"
      )
    ) {
      return;
    }

    try {
      await blogApi.remove(id);

      await loadBlogs();

      if (editingId === id) {
        resetForm();
      }

      alert("Blog deleted successfully.");
    } catch (err) {
      alert(err.message || "Unable to delete blog.");
    }
  };

  // ================= IMAGE UPLOAD =================

  const handleImageChange = async (e) => {
    const file = e.target.files?.[0];

    e.target.value = "";

    if (!file) return;

    if (
      !["image/png", "image/jpeg", "image/webp"].includes(
        file.type
      )
    ) {
      alert("Please select a PNG, JPG, or WebP image.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      alert("Image size must be less than 5 MB.");
      return;
    }

    try {
      const { url } = await blogApi.uploadImage(file);

      updateField("image", url);
    } catch (err) {
      alert(err.message || "Image upload failed.");
    }
  };

  // ================= SEARCH BLOGS =================

  const filteredBlogs = blogs.filter((blog) => {
    const query = search.toLowerCase();

    return [
      blog.title,
      blog.author,
      blog.category,
      blog.description,
    ].some((value) =>
      (value || "").toLowerCase().includes(query)
    );
  });

  // ================= UI =================

  return (
    <div className="min-h-screen bg-[#0b0f10] text-[#e8eeee]">

      {/* ================= HEADER ================= */}

      <header className="border-b border-white/10 bg-[#12181a]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-5 md:px-8">

          <div>
            <p className="text-sm font-bold tracking-[0.2em] text-[#ffd21c]">
              Konsole
            </p>

            <h1 className="mt-1 text-xl font-bold text-white">
              Admin Dashboard
            </h1>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center gap-2 rounded-xl bg-[#ffd21c] px-4 py-2.5 text-sm font-semibold text-[#111516] transition hover:bg-[#ffe066]"
            >
              <LogOut size={17} />
              Logout
            </button>
          </div>

        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-12 px-5 py-8 md:px-8 md:py-10">

        {/* ================= BLOG MANAGEMENT ================= */}

        <section id="articles">

          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">

            <div>
              <p className="mb-2 text-sm font-semibold tracking-wider text-[#ffd21c]">
                CONTENT MANAGEMENT
              </p>

              <h2 className="text-2xl font-bold tracking-tight text-white md:text-3xl">
                Your Blogs
              </h2>

              <p className="mt-2 text-sm leading-6 text-[#98a4a6]">
                View and manage your Konsole Journal blog posts.
              </p>
            </div>

            <a
              href="/admin/hero"

              className="flex items-center gap-2 rounded-xl bg-[#1cffb3] px-5 py-3 text-sm font-semibold text-[#111516] shadow-sm transition hover:bg-[#ffe066]"
            >
              <Plus size={18} />
              Change Hero
            </a>

            <a
              href="#create-article"
              onClick={resetForm}
              className="flex items-center gap-2 rounded-xl bg-[#ffd21c] px-5 py-3 text-sm font-semibold text-[#111516] shadow-sm transition hover:bg-[#ffe066]"
            >
              <Plus size={18} />
              Create Blog
            </a>

          </div>

          {/* Search bar */}

          <div className="mb-5 flex items-center gap-3 rounded-xl border border-white/10 bg-[#12181a] px-4 py-3.5">

            <Search size={19} className="text-[#748184]" />

            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by article title, author, or category..."
              className="w-full bg-transparent text-sm text-white outline-none placeholder:text-[#697476]"
            />

          </div>

          {/* Existing articles */}

          <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#12181a] shadow-xl shadow-black/10">

            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">

              <div className="flex items-center gap-2">
                <BookOpen size={19} className="text-[#ffd21c]" />

                <h3 className="font-semibold text-white">
                  All Blog Posts
                </h3>
              </div>

              <span className="rounded-full bg-[#ffd21c]/10 px-3 py-1.5 text-xs font-semibold text-[#ffd21c]">
                {filteredBlogs.length} articles
              </span>

            </div>

            {filteredBlogs.length > 0 ? (

              <div className="overflow-x-auto">

                <table className="w-full min-w-[950px] text-left">

                  <thead className="bg-[#0b0f10] text-xs uppercase tracking-wider text-[#98a4a6]">
                    <tr>
                      <th className="px-5 py-4 font-semibold">
                        Article
                      </th>

                      <th className="px-5 py-4 font-semibold">
                        Author
                      </th>

                      <th className="px-5 py-4 font-semibold">
                        Category
                      </th>

                      <th className="px-5 py-4 font-semibold">
                        Date
                      </th>

                      <th className="px-5 py-4 font-semibold">
                        Status
                      </th>

                      <th className="px-5 py-4 text-right font-semibold">
                        Actions
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-white/10">

                    {filteredBlogs.map((blog) => (

                      <tr
                        key={blog.id}
                        className="transition hover:bg-white/[0.03]"
                      >

                        <td className="px-5 py-4">

                          <div className="flex items-center gap-3">

                            {blog.image ? (
                              <img
                                src={imageUrl(blog.image)}
                                alt={blog.title || "Blog cover"}
                                className="h-12 w-16 rounded-lg object-cover"
                              />
                            ) : (
                              <div className="flex h-12 w-16 items-center justify-center rounded-lg bg-[#ffd21c]/10 text-[#ffd21c]">
                                <ImageIcon size={20} />
                              </div>
                            )}

                            <div className="max-w-xs">
                              <p className="font-semibold text-[#e8eeee]">
                                {blog.title || "Untitled Article"}
                              </p>

                              <p className="mt-1 truncate text-xs text-[#748184]">
                                {blog.description || "No description"}
                              </p>
                            </div>

                          </div>

                        </td>

                        <td className="px-5 py-4 text-sm text-[#b8c2c3]">
                          {blog.author || "—"}
                        </td>

                        <td className="px-5 py-4">
                          <span className="inline-block rounded-full bg-[#ffd21c]/10 px-3 py-1.5 text-xs font-medium text-[#ffd21c]">
                            {blog.category || "Uncategorized"}
                          </span>
                        </td>

                        <td className="px-5 py-4 text-sm text-[#98a4a6]">
                          {formatDateForDisplay(blog.date)}
                        </td>

                        <td className="px-5 py-4">
                          <span
                            className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                              blog.status === "published"
                                ? "bg-emerald-400/10 text-emerald-300"
                                : "bg-amber-400/10 text-amber-300"
                            }`}
                          >
                            {blog.status || "draft"}
                          </span>
                        </td>

                        <td className="px-5 py-4">

                          <div className="flex justify-end gap-2">

                            <button
                              type="button"
                              onClick={() => handleEdit(blog)}
                              aria-label={`Edit ${blog.title || "article"}`}
                              className="rounded-lg border border-white/10 p-2.5 text-[#b8c2c3] transition hover:border-[#ffd21c]/30 hover:bg-[#ffd21c]/10 hover:text-[#ffd21c]"
                            >
                              <Pencil size={16} />
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDelete(blog.id)}
                              aria-label={`Delete ${blog.title || "article"}`}
                              className="rounded-lg border border-white/10 p-2.5 text-[#98a4a6] transition hover:border-red-400/30 hover:bg-red-400/10 hover:text-red-400"
                            >
                              <Trash2 size={16} />
                            </button>

                          </div>

                        </td>

                      </tr>

                    ))}

                  </tbody>

                </table>

              </div>

            ) : (

              <div className="px-6 py-16 text-center">

                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#ffd21c]/10 text-[#ffd21c]">
                  <BookOpen size={25} />
                </div>

                <h3 className="font-semibold text-white">
                  No articles to display
                </h3>

                <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-[#98a4a6]">
                  {search
                    ? "No articles match your search. Try another keyword."
                    : "Create your first journal article using the editor below."}
                </p>

                <a
                  href="#create-article"
                  onClick={resetForm}
                  className="mt-5 inline-flex items-center gap-2 font-semibold text-[#ffd21c] transition hover:text-[#ffe066]"
                >
                  <Plus size={17} />
                  Create a blog
                </a>

              </div>

            )}

          </div>

        </section>

        {/* ================= CREATE / EDIT ARTICLE ================= */}

        <section id="create-article" className="scroll-mt-8">

          <div className="mb-6">

            <p className="mb-2 text-sm font-semibold tracking-wider text-[#ffd21c]">
              CONTENT EDITOR
            </p>

            <h2 className="text-2xl font-bold tracking-tight text-white md:text-3xl">
              {editingId !== null
                ? "Edit Article"
                : "Create a New Article"}
            </h2>

            <p className="mt-2 text-sm leading-6 text-[#98a4a6]">
              Share fresh perspectives, practical insights, and ideas that help
              founders and businesses grow.
            </p>

          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSubmit("published");
            }}
            className="rounded-2xl border border-white/10 bg-[#12181a] p-6 shadow-xl shadow-black/10 md:p-9"
          >

            <div className="space-y-7">

              {/* Blog ID and Publication Date */}

              <div className="grid gap-6 md:grid-cols-2">

                <div>
                  <label className="mb-2 block text-sm font-semibold text-[#e8eeee]">
                    Blog ID
                  </label>

                  <input
                    type="number"
                    value={form.id ?? ""}
                    readOnly
                    placeholder="Generated automatically"
                    className="w-full rounded-xl border border-white/10 bg-[#0b0f10] px-4 py-3.5 text-sm text-[#748184] outline-none"
                  />

                  <p className="mt-1 text-xs text-[#748184]">
                    IDs are assigned automatically to new blogs.
                  </p>
                </div>

                {/* Editable Publication Date */}

                <div>
                  <label className="mb-2 block text-sm font-semibold text-[#e8eeee]">
                    Publication Date
                  </label>

                  <input
                    type="date"
                    required
                    value={form.date || ""}
                    onChange={(e) =>
                      updateField("date", e.target.value)
                    }
                    className="w-full rounded-xl border border-white/10 bg-[#0b0f10] px-4 py-3.5 text-sm text-[#e8eeee] outline-none transition focus:border-[#ffd21c] focus:ring-4 focus:ring-[#ffd21c]/10"
                  />

                  <p className="mt-1 text-xs text-[#748184]">
                    Select the date you want displayed on your blog.
                  </p>
                </div>

              </div>

              {/* Blog Title */}

              <div>
                <label className="mb-2 block text-sm font-semibold text-[#e8eeee]">
                  Blog Title
                </label>

                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) =>
                    updateField("title", e.target.value)
                  }
                  placeholder="Give your blog a compelling title"
                  className="w-full rounded-xl border border-white/10 bg-[#0b0f10] px-4 py-3.5 text-sm text-[#e8eeee] outline-none transition placeholder:text-[#697476] focus:border-[#ffd21c] focus:ring-4 focus:ring-[#ffd21c]/10"
                />
              </div>

              {/* Author and Category */}

              <div className="grid gap-6 md:grid-cols-2">

                <div>
                  <label className="mb-2 block text-sm font-semibold text-[#e8eeee]">
                    Author Name
                  </label>

                  <input
                    type="text"
                    value={form.author}
                    onChange={(e) =>
                      updateField("author", e.target.value)
                    }
                    placeholder="Enter author name"
                    className="w-full rounded-xl border border-white/10 bg-[#0b0f10] px-4 py-3.5 text-sm text-[#e8eeee] outline-none transition placeholder:text-[#697476] focus:border-[#ffd21c] focus:ring-4 focus:ring-[#ffd21c]/10"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-[#e8eeee]">
                    Category
                  </label>

                  <input
                    type="text"
                    required
                    value={form.category}
                    onChange={(e) =>
                      updateField("category", e.target.value)
                    }
                    placeholder="Enter blog category"
                    className="w-full rounded-xl border border-white/10 bg-[#0b0f10] px-4 py-3.5 text-sm text-[#e8eeee] outline-none transition placeholder:text-[#697476] focus:border-[#ffd21c] focus:ring-4 focus:ring-[#ffd21c]/10"
                  />
                </div>

              </div>

              {/* Description */}

              <div>
                <label className="mb-2 block text-sm font-semibold text-[#e8eeee]">
                  Short Description
                </label>

                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) =>
                    updateField("description", e.target.value)
                  }
                  placeholder="Write a short introduction to your blog..."
                  className="w-full resize-y rounded-xl border border-white/10 bg-[#0b0f10] px-4 py-3.5 text-sm leading-6 text-[#e8eeee] outline-none transition placeholder:text-[#697476] focus:border-[#ffd21c] focus:ring-4 focus:ring-[#ffd21c]/10"
                />
              </div>

              {/* Blog Content */}

              <div>
                <label className="mb-2 block text-sm font-semibold text-[#e8eeee]">
                  Blog Content
                </label>

                <textarea
                  rows={9}
                  required
                  value={form.content}
                  onChange={(e) =>
                    updateField("content", e.target.value)
                  }
                  placeholder="Start writing your blog..."
                  className="w-full resize-y rounded-xl border border-white/10 bg-[#0b0f10] px-4 py-3.5 text-sm leading-7 text-[#e8eeee] outline-none transition placeholder:text-[#697476] focus:border-[#ffd21c] focus:ring-4 focus:ring-[#ffd21c]/10"
                />
              </div>

              {/* Cover Image */}

              <div>
                <label className="mb-2 block text-sm font-semibold text-[#e8eeee]">
                  Cover Image
                </label>

                <div className="rounded-xl border border-dashed border-white/10 bg-[#0b0f10] p-5">

                  {form.image ? (

                    <div className="space-y-4">

                      <img
                        src={imageUrl(form.image)}
                        alt={form.title || "Cover preview"}
                        className="max-h-64 w-full rounded-xl border border-white/10 object-cover"
                      />

                      <div className="flex flex-wrap gap-3">

                        <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-[#12181a] px-4 py-2.5 text-sm font-semibold text-[#d1d9da] transition hover:border-[#ffd21c]/30 hover:bg-[#ffd21c]/5">
                          <ImageIcon size={17} />
                          Change Image

                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            className="hidden"
                            onChange={handleImageChange}
                          />
                        </label>

                        <button
                          type="button"
                          onClick={() => updateField("image", "")}
                          className="inline-flex items-center gap-2 rounded-xl border border-red-400/20 bg-[#12181a] px-4 py-2.5 text-sm font-semibold text-red-400 transition hover:bg-red-400/10"
                        >
                          Remove Image
                        </button>

                      </div>

                    </div>

                  ) : (

                    <label className="flex cursor-pointer flex-col items-center justify-center gap-3 py-7 text-center">

                      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#ffd21c]/10 text-[#ffd21c]">
                        <ImageIcon size={24} strokeWidth={1.7} />
                      </div>

                      <div>
                        <p className="text-sm font-semibold text-[#e8eeee]">
                          Upload your blog cover image
                        </p>

                        <p className="mt-1 text-xs text-[#98a4a6]">
                          PNG, JPG, or WebP · Maximum 5 MB
                        </p>
                      </div>

                      <span className="inline-flex items-center gap-2 rounded-xl bg-[#ffd21c] px-5 py-2.5 text-sm font-semibold text-[#111516] transition hover:bg-[#ffe066]">
                        <Upload size={17} />
                        Choose Image
                      </span>

                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={handleImageChange}
                      />

                    </label>

                  )}

                </div>
              </div>

              {/* Blog Status */}

              <div>
                <label className="mb-2 block text-sm font-semibold text-[#e8eeee]">
                  Blog Status
                </label>

                <p className="text-sm leading-6 text-[#98a4a6]">
                  Save Draft keeps the blog as a draft in this dashboard.
                  Publish Blog marks it as published.
                </p>
              </div>

              {/* Form Buttons */}

              <div className="flex flex-col gap-3 border-t border-white/10 pt-6 sm:flex-row sm:justify-end">

                <button
                  type="button"
                  onClick={() => handleSubmit("draft")}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#0b0f10] px-5 py-3 text-sm font-semibold text-[#d1d9da] transition hover:border-white/20 hover:bg-white/5"
                >
                  <Save size={17} />
                  Save Draft
                </button>

                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#ffd21c] px-6 py-3 text-sm font-semibold text-[#111516] shadow-sm transition hover:bg-[#ffe066]"
                >
                  <Send size={17} />
                  {editingId !== null
                    ? "Update Blog"
                    : "Publish Blog"}
                </button>

                {editingId !== null && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="inline-flex items-center justify-center rounded-xl border border-white/10 px-5 py-3 text-sm font-semibold text-[#b8c2c3] transition hover:bg-white/5 hover:text-white"
                  >
                    Cancel Edit
                  </button>
                )}

              </div>

            </div>

          </form>

        </section>

        {/* ================= FOOTER ================= */}

        <footer className="border-t border-white/10 py-6 text-center text-sm text-[#748184]">
          © {new Date().getFullYear()} Konsole. Admin Dashboard.
        </footer>

      </main>
    </div>
  );
}
