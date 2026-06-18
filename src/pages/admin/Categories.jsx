import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import AdminLayout from '../../components/AdminLayout.jsx';
import Loading from '../../components/Loading.jsx';
import api from '../../config/api.js';
import { FaEdit, FaPlus, FaTrash, FaEllipsisV } from 'react-icons/fa';
import { FiSearch, FiFilter } from 'react-icons/fi';

const Categories = () => {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [name, setName] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [activeMenu, setActiveMenu] = useState(null);
  const [menuPos, setMenuPos] = useState({ top: 0, right: 0 });
  const [statusFilter, setStatusFilter] = useState('');
  const [activeHeaderDropdown, setActiveHeaderDropdown] = useState(null);
  const STATUS_OVERRIDES_KEY = 'category_status_overrides_v1';

  const toBoolStatus = (value, fallback = true) => {
    if (value === undefined || value === null) return fallback;
    if (typeof value === 'boolean') return value;
    if (typeof value === 'number') return value === 1;
    if (typeof value === 'string') {
      const normalized = value.trim().toLowerCase();
      if (['true', '1', 'active', 'yes'].includes(normalized)) return true;
      if (['false', '0', 'inactive', 'no'].includes(normalized)) return false;
    }
    return fallback;
  };

  const getStatusOverrides = () => {
    try {
      const raw = localStorage.getItem(STATUS_OVERRIDES_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  };

  const setStatusOverride = (id, value) => {
    try {
      const current = getStatusOverrides();
      current[String(id)] = !!value;
      localStorage.setItem(STATUS_OVERRIDES_KEY, JSON.stringify(current));
    } catch {
      // ignore storage failures
    }
  };

  const removeStatusOverride = (id) => {
    try {
      const current = getStatusOverrides();
      delete current[String(id)];
      localStorage.setItem(STATUS_OVERRIDES_KEY, JSON.stringify(current));
    } catch {
      // ignore storage failures
    }
  };

  const fetchCategories = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get('/categories');
      const list = Array.isArray(res.data?.categories)
        ? res.data.categories
        : Array.isArray(res.data)
          ? res.data
          : [];
      const overrides = getStatusOverrides();
      const mapped = list.map((c) => {
        const hasBackendStatus = c?.is_active !== undefined && c?.is_active !== null;
        const effectiveStatus = hasBackendStatus
          ? toBoolStatus(c.is_active, true)
          : (overrides[String(c.id)] ?? true);
        return { ...c, is_active: effectiveStatus };
      });
      setCategories(mapped);
    } catch (err) {
      console.error('Fetch categories error:', err);
      setCategories([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  useEffect(() => {
    const handleOutside = () => setActiveHeaderDropdown(null);
    document.addEventListener('click', handleOutside);
    return () => document.removeEventListener('click', handleOutside);
  }, []);

  const filtered = useMemo(() => {
    let list = categories;
    if (search) {
      const q = search.toLowerCase();
      list = list.filter((c) => (c.name || '').toLowerCase().includes(q));
    }
    if (statusFilter !== '') {
      const wanted = statusFilter === 'true';
      list = list.filter((c) => toBoolStatus(c.is_active, true) === wanted);
    }
    return list;
  }, [categories, search, statusFilter]);

  const openCreate = () => {
    setEditingCategory(null);
    setName('');
    setIsActive(true);
    setShowModal(true);
  };

  const openEdit = (category) => {
    setEditingCategory(category);
    setName(category?.name || '');
    setIsActive(toBoolStatus(category?.is_active, true));
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingCategory(null);
    setName('');
    setIsActive(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      alert('Category name is required');
      return;
    }

    try {
      if (editingCategory?.id) {
        await api.put(`/categories/${editingCategory.id}`, { name: trimmed, is_active: isActive });
        setStatusOverride(editingCategory.id, isActive);
      } else {
        const created = await api.post('/categories', { name: trimmed, is_active: isActive });
        const createdId = created?.data?.id || created?.data?.category?.id;
        if (createdId !== undefined) setStatusOverride(createdId, isActive);
      }
      closeModal();
      fetchCategories();
    } catch (err) {
      console.error('Save category error:', err);
      alert(err.response?.data?.error || err.response?.data?.message || 'Failed to save category');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this category?')) return;
    try {
      await api.delete(`/categories/${id}`);
      removeStatusOverride(id);
      fetchCategories();
    } catch (err) {
      console.error('Delete category error:', err);
      alert(err.response?.data?.error || err.response?.data?.message || 'Failed to delete category');
    }
  };

  if (loading) {
    return (
      <AdminLayout>
        <Loading />
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
          <div className="flex items-center gap-3 animate-slide-up opacity-0">
            <div className="w-1.5 h-8 bg-[var(--brand-primary)] rounded-full shadow-[0_0_10px_rgba(249,115,22,0.4)]"></div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-[0.1em] text-[var(--text-primary)]" style={{ fontFamily: '"Outfit", sans-serif' }}>
              {"Categories".split("").map((char, i) => (
                <span
                  key={i}
                  className="animate-letter-pop"
                  style={{ animationDelay: `${300 + (char === " " ? 0 : i * 50)}ms` }}
                >
                  {char === " " ? "\u00A0" : char}
                </span>
              ))}
            </h1>
          </div>
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[var(--brand-primary)] text-white font-bold"
          >
            <FaPlus />
            Add Category
          </button>
        </div>

        <div
          style={{ animationDelay: '100ms' }}
          className="mb-6 relative max-w-md group animate-slide-up opacity-0"
        >
          <FiSearch
            className="absolute left-3 sm:left-4 top-1/2 -translate-y-1/2 text-[var(--text-secondary)] group-focus-within:text-[var(--brand-primary)] transition-colors"
            size={18}
          />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by category..."
            className="w-full px-10 sm:px-12 py-3 sm:py-3.5 text-center rounded-xl sm:rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] text-[var(--text-primary)] focus:outline-none focus:ring-2 sm:focus:ring-4 focus:ring-[var(--brand-primary)]/20 focus:border-[var(--brand-primary)] font-medium text-xs sm:text-sm transition-all shadow-sm hover:border-[var(--brand-primary)]/50"
          />
        </div>

        <div className="rounded-xl border border-[var(--border-default)] overflow-hidden bg-[var(--surface-card)]">
          <table className="w-full">
            <thead className="bg-[var(--brand-primary)] text-white">
              <tr>
                <th className="px-4 py-2 text-left text-xs uppercase">S.No</th>
                <th className="px-4 py-2 text-left text-xs uppercase">Category Name</th>
                <th className="px-4 py-2 text-left text-xs uppercase relative">
                  <div className="flex items-center gap-2">
                    <span>Status</span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveHeaderDropdown(activeHeaderDropdown === 'status' ? null : 'status');
                      }}
                      className="hover:scale-110 transition-transform"
                    >
                      <FiFilter size={14} className={statusFilter !== '' ? 'text-black' : 'text-black/80'} />
                    </button>
                    {activeHeaderDropdown === 'status' && (
                      <div
                        className="absolute top-full left-0 mt-1 w-36 bg-[var(--surface-card)] text-[var(--text-primary)] rounded-xl shadow-2xl border border-[var(--border-default)] py-2 z-50 overflow-hidden"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {[
                          { label: 'All Status', value: '' },
                          { label: 'Active', value: 'true' },
                          { label: 'Inactive', value: 'false' },
                        ].map((opt) => (
                          <button
                            key={opt.label}
                            onClick={() => {
                              setStatusFilter(opt.value);
                              setActiveHeaderDropdown(null);
                            }}
                            className={`w-full px-4 py-2 text-left text-xs font-medium hover:bg-[var(--surface-muted)] transition-colors ${
                              statusFilter === opt.value ? 'bg-[var(--brand-primary)]/10 text-[var(--brand-primary)]' : ''
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </th>
                <th className="px-4 py-2 text-left text-xs uppercase">Created</th>
                <th className="px-4 py-2 text-center text-xs uppercase">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-default)]">
              {filtered.map((c, idx) => (
                <tr key={c.id}>
                  <td className="px-4 py-3">{idx + 1}</td>
                  <td className="px-4 py-3 font-semibold">{c.name}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex px-2.5 py-1 rounded-full text-xs font-bold ${
                        toBoolStatus(c.is_active, true)
                          ? 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20'
                          : 'bg-rose-500/10 text-rose-600 border border-rose-500/20'
                      }`}
                    >
                      {toBoolStatus(c.is_active, true) ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-4 py-3">{new Date(c.created_at || c.createdAt || Date.now()).toLocaleDateString('en-IN')}</td>
                  <td className="px-4 py-3 text-center relative">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        const rect = e.currentTarget.getBoundingClientRect();
                        setMenuPos({ top: rect.bottom + 10, right: window.innerWidth - rect.right });
                        setActiveMenu(activeMenu === c.id ? null : c.id);
                      }}
                      className={`p-2 rounded-lg hover:bg-[var(--surface-muted)] text-[var(--brand-primary)] transition-colors ${
                        activeMenu === c.id ? 'bg-[var(--surface-muted)]' : ''
                      }`}
                    >
                      <FaEllipsisV className="text-base" />
                    </button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-[var(--text-secondary)]">
                    No categories found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-[9999] bg-black/60 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-6">
            <h2 className="text-xl font-bold mb-4">{editingCategory ? 'Edit Category' : 'Add Category'}</h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Category name"
                className="w-full px-4 py-3 rounded-xl border border-[var(--border-default)] bg-[var(--surface-main)]"
              />
              <div>
                <label className="block text-xs font-bold uppercase tracking-widest text-[var(--text-secondary)] mb-2">
                  Status
                </label>
                <div
                  onClick={() => setIsActive((prev) => !prev)}
                  className={`w-14 h-8 flex items-center rounded-full p-1 cursor-pointer transition-colors duration-300 ${
                    isActive ? 'bg-[#4ade80]' : 'bg-gray-300'
                  }`}
                  role="switch"
                  aria-checked={isActive}
                  aria-label="Toggle category status"
                >
                  <div
                    className={`bg-white w-6 h-6 rounded-full shadow-none transform transition-transform duration-300 ${
                      isActive ? 'translate-x-6' : 'translate-x-0'
                    }`}
                  />
                </div>
              </div>
              <div className="flex gap-3">
                <button type="submit" className="flex-1 py-3 rounded-xl bg-[var(--brand-primary)] text-white font-bold">
                  Save
                </button>
                <button type="button" onClick={closeModal} className="flex-1 py-3 rounded-xl bg-[var(--surface-muted)] font-bold">
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {activeMenu &&
        createPortal(
          <div className="fixed inset-0 z-[9999]" onClick={() => setActiveMenu(null)}>
            <div
              className="absolute bg-[var(--surface-card)] rounded-xl shadow-2xl border border-[var(--border-default)] py-1 w-44 animate-in fade-in zoom-in-95 duration-100 overflow-hidden"
              style={{
                top: `${menuPos.top}px`,
                right: `${menuPos.right}px`,
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={() => {
                  const selected = categories.find((cat) => cat.id === activeMenu);
                  setActiveMenu(null);
                  if (selected) openEdit(selected);
                }}
                className="w-full text-left px-4 py-2.5 text-sm font-bold text-[var(--text-primary)] hover:bg-[var(--surface-muted)] flex items-center gap-2 transition-colors"
              >
                <FaEdit size={14} className="text-[var(--brand-primary)]" />
                <span>Edit</span>
              </button>
              <div className="h-px bg-[var(--border-default)] my-1" />
              <button
                onClick={() => {
                  const id = activeMenu;
                  setActiveMenu(null);
                  handleDelete(id);
                }}
                className="w-full text-left px-4 py-2.5 text-sm font-bold text-rose-500 hover:bg-rose-500/10 flex items-center gap-2 transition-colors"
              >
                <FaTrash size={14} />
                <span>Delete</span>
              </button>
            </div>
          </div>,
          document.body
        )}
    </AdminLayout>
  );
};

export default Categories;
