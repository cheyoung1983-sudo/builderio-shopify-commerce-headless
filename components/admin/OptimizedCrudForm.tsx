import React, { useState, useTransition, useMemo, useCallback } from 'react'
import { Plus, Trash2, Edit2, Search, Loader2 } from 'lucide-react'

export interface CrudItem {
  id: string
  title: string
  category: string
  status: 'active' | 'pending' | 'archived'
  updatedAt: string
}

interface OptimizedCrudFormProps {
  initialItems: CrudItem[]
  onSaveItem?: (item: CrudItem) => Promise<void>
  onDeleteItem?: (id: string) => Promise<void>
}

export const OptimizedCrudForm: React.FC<OptimizedCrudFormProps> = ({
  initialItems,
  onSaveItem,
  onDeleteItem,
}) => {
  const [items, setItems] = useState<CrudItem[]>(initialItems)
  const [searchQuery, setSearchQuery] = useState('')
  const [titleInput, setTitleInput] = useState('')
  const [categoryInput, setCategoryInput] = useState('General')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  // Filter items efficiently with useMemo (Vercel Best Practice 5.1 / 7.13)
  const filteredItems = useMemo(() => {
    const query = searchQuery.toLowerCase().trim()
    if (!query) return items
    return items.filter(
      (item) =>
        item.title.toLowerCase().includes(query) ||
        item.category.toLowerCase().includes(query)
    )
  }, [items, searchQuery])

  // Functional setState updates (Vercel Best Practice 5.11)
  const handleSave = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault()
      if (!titleInput.trim()) {
        setError('Title is required')
        return
      }
      setError(null)

      startTransition(() => {
        void (async () => {
          try {
            if (editingId) {
              const updatedItem: CrudItem = {
                id: editingId,
                title: titleInput.trim(),
                category: categoryInput,
                status: 'active',
                updatedAt: new Date().toISOString(),
              }
              if (onSaveItem) await onSaveItem(updatedItem)
              setItems((curr) =>
                curr.map((item) => (item.id === editingId ? updatedItem : item))
              )
              setEditingId(null)
            } else {
              const newItem: CrudItem = {
                id: `item-${Date.now()}`,
                title: titleInput.trim(),
                category: categoryInput,
                status: 'active',
                updatedAt: new Date().toISOString(),
              }
              if (onSaveItem) await onSaveItem(newItem)
              setItems((curr) => [newItem, ...curr])
            }
            setTitleInput('')
            setCategoryInput('General')
          } catch (err: unknown) {
            setError(err instanceof Error ? err.message : 'Failed to save item')
          }
        })()
      })
    },
    [titleInput, categoryInput, editingId, onSaveItem]
  )

  const handleEdit = useCallback((item: CrudItem) => {
    setEditingId(item.id)
    setTitleInput(item.title)
    setCategoryInput(item.category)
    setError(null)
  }, [])

  const handleDelete = useCallback(
    (id: string) => {
      startTransition(() => {
        void (async () => {
          try {
            if (onDeleteItem) await onDeleteItem(id)
            setItems((curr) => curr.filter((item) => item.id !== id))
          } catch (err: unknown) {
            setError(err instanceof Error ? err.message : 'Failed to delete item')
          }
        })()
      })
    },
    [onDeleteItem]
  )

  return (
    <div className="max-w-4xl mx-auto p-6 bg-white border border-neutral-200 rounded-2xl shadow-xs space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-neutral-900 tracking-tight">
            Optimized CRUD Management
          </h2>
          <p className="text-xs text-neutral-600">
            Powered by Vercel React Best Practices (Transitions, Memoization &amp; Functional State).
          </p>
        </div>

        {/* Search Bar */}
        <div className="relative">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search items..."
            className="w-full sm:w-64 pl-9 pr-4 py-2 text-xs rounded-xl border border-neutral-300 bg-neutral-50/50 text-neutral-900 focus:bg-white focus:border-neutral-900 focus:outline-none"
          />
          <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-2.5 pointer-events-none" />
        </div>
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs rounded-xl">
          {error}
        </div>
      )}

      {/* Form */}
      <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end bg-neutral-50 p-4 rounded-xl border border-neutral-200">
        <div className="sm:col-span-5 space-y-1">
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-700">
            Title
          </label>
          <input
            type="text"
            value={titleInput}
            onChange={(e) => setTitleInput(e.target.value)}
            placeholder="Enter item title..."
            className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-300 bg-white text-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-900"
          />
        </div>

        <div className="sm:col-span-4 space-y-1">
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-700">
            Category
          </label>
          <input
            type="text"
            value={categoryInput}
            onChange={(e) => setCategoryInput(e.target.value)}
            placeholder="Category..."
            className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-300 bg-white text-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-900"
          />
        </div>

        <div className="sm:col-span-3">
          <button
            type="submit"
            disabled={isPending}
            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-neutral-900 hover:bg-neutral-800 rounded-lg shadow-xs transition-colors cursor-pointer disabled:opacity-50"
          >
            {isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : editingId ? (
              <Edit2 className="w-4 h-4" />
            ) : (
              <Plus className="w-4 h-4" />
            )}
            <span>{editingId ? 'Update Item' : 'Add Item'}</span>
          </button>
        </div>
      </form>

      {/* Item List */}
      <div className="border border-neutral-200 rounded-xl overflow-hidden">
        {filteredItems.length === 0 ? (
          <div className="p-8 text-center text-xs text-neutral-500">
            No items found.
          </div>
        ) : (
          <div className="divide-y divide-neutral-200">
            {filteredItems.map((item) => (
              <div
                key={item.id}
                className="p-4 flex items-center justify-between gap-4 hover:bg-neutral-50/50 transition-colors"
              >
                <div>
                  <h4 className="text-sm font-semibold text-neutral-900">
                    {item.title}
                  </h4>
                  <div className="flex items-center gap-2 text-[11px] text-neutral-500 mt-0.5">
                    <span className="px-2 py-0.5 rounded-full bg-neutral-100 font-medium text-neutral-800">
                      {item.category}
                    </span>
                    <span>•</span>
                    <span>Updated {new Date(item.updatedAt).toLocaleDateString()}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleEdit(item)}
                    className="p-1.5 text-neutral-600 hover:text-neutral-900 rounded-lg hover:bg-neutral-100 transition-colors cursor-pointer"
                    aria-label="Edit item"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    className="p-1.5 text-red-600 hover:text-red-900 rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
                    aria-label="Delete item"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default OptimizedCrudForm
