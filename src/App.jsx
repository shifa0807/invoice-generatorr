
import { useEffect, useMemo, useState } from "react";
import {
  LayoutDashboard, FilePlus2, Files, Users, ChartNoAxesCombined,
  Settings, Search, Bell, Plus, Trash2, Copy, Download, Eye,
  CheckCircle2, Clock3, AlertCircle, TrendingUp, Wallet,
  ArrowUpRight, ArrowDownRight, Moon, Sun, Menu, X,
  ChevronDown, FileText, Mail, Phone, MapPin, Building2,
  CalendarDays, IndianRupee, Percent, CreditCard, Save,
  Pencil, Filter, Receipt, Sparkles
} from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import "./App.css";

const initialBusiness = {
  name: "Your Business",
  tagline: "Professional Services & Solutions",
  email: "hello@yourbusiness.com",
  phone: "+91 98765 43210",
  address: "Mumbai, Maharashtra, India",
  gstin: "",
  upi: "",
  bank: "",
  account: "",
  ifsc: "",
};

const blankForm = {
  customer: "",
  email: "",
  phone: "",
  address: "",
  date: new Date().toISOString().slice(0, 10),
  dueDate: "",
  tax: 18,
  discount: 0,
  discountType: "percent",
  notes: "Thank you for your business!",
  items: [{ id: 1, name: "", quantity: 1, price: 0 }],
};

const readStorage = (key, fallback) => {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
};

const money = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);

const dateFormat = (value) => {
  if (!value) return "Not set";
  return new Date(value + "T00:00:00").toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const calculate = (items, discount, discountType, tax) => {
  const subtotal = items.reduce(
    (sum, item) => sum + Number(item.quantity || 0) * Number(item.price || 0),
    0
  );
  const discountAmount = discountType === "percent"
    ? subtotal * Number(discount || 0) / 100
    : Number(discount || 0);
  const taxable = Math.max(0, subtotal - discountAmount);
  const taxAmount = taxable * Number(tax || 0) / 100;

  return {
    subtotal,
    discountAmount,
    taxable,
    taxAmount,
    total: taxable + taxAmount,
  };
};

function App() {
  const [view, setView] = useState("Dashboard");
  const [dark, setDark] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [showPreview, setShowPreview] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const [business, setBusiness] = useState(() =>
    readStorage("invoxa-business", initialBusiness)
  );
  const [invoices, setInvoices] = useState(() =>
    readStorage("invoxa-invoices", [])
  );
  const [form, setForm] = useState(blankForm);

  useEffect(() => {
    localStorage.setItem("invoxa-business", JSON.stringify(business));
  }, [business]);

  useEffect(() => {
    localStorage.setItem("invoxa-invoices", JSON.stringify(invoices));
  }, [invoices]);

  const invoiceNumber = editingId
    ? invoices.find((invoice) => invoice.id === editingId)?.number
    : `INV-${new Date().getFullYear()}-${String(invoices.length + 1).padStart(3, "0")}`;

  const totals = useMemo(
    () => calculate(form.items, form.discount, form.discountType, form.tax),
    [form]
  );

  const stats = useMemo(() => {
    const paid = invoices.filter((i) => i.status === "Paid");
    const pending = invoices.filter((i) => i.status === "Pending");
    const overdue = invoices.filter((i) => i.status === "Overdue");

    return {
      revenue: paid.reduce((sum, i) => sum + i.total, 0),
      pending: pending.reduce((sum, i) => sum + i.total, 0),
      overdue: overdue.reduce((sum, i) => sum + i.total, 0),
      count: invoices.length,
      paidCount: paid.length,
      pendingCount: pending.length,
      overdueCount: overdue.length,
    };
  }, [invoices]);

  const customers = useMemo(() => {
    const map = new Map();
    invoices.forEach((invoice) => {
      if (invoice.customer) {
        const key = invoice.email || invoice.customer;
        if (!map.has(key)) {
          map.set(key, {
            name: invoice.customer,
            email: invoice.email,
            phone: invoice.phone,
            address: invoice.address,
            count: 0,
            total: 0,
          });
        }
        const customer = map.get(key);
        customer.count += 1;
        customer.total += invoice.total;
      }
    });
    return [...map.values()];
  }, [invoices]);

  const filteredInvoices = invoices.filter((invoice) => {
    const term = search.toLowerCase();
    const matchesSearch =
      invoice.number.toLowerCase().includes(term) ||
      invoice.customer.toLowerCase().includes(term) ||
      invoice.email.toLowerCase().includes(term);

    const matchesStatus =
      statusFilter === "All" || invoice.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const updateForm = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const updateItem = (id, field, value) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((item) =>
        item.id === id
          ? {
              ...item,
              [field]: field === "name" ? value : Math.max(0, Number(value)),
            }
          : item
      ),
    }));
  };

  const addItem = () => {
    setForm((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        { id: Date.now(), name: "", quantity: 1, price: 0 },
      ],
    }));
  };

  const duplicateItem = (item) => {
    setForm((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        { ...item, id: Date.now() },
      ],
    }));
  };

  const removeItem = (id) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.filter((item) => item.id !== id),
    }));
  };

  const resetForm = () => {
    setForm(blankForm);
    setEditingId(null);
    setShowPreview(false);
  };

  const openCreate = () => {
    resetForm();
    setView("Create Invoice");
  };

  const saveInvoice = (status = "Pending") => {
    if (!form.customer.trim() || !form.email.trim() || !form.phone.trim()) {
      alert("Please enter customer name, email and phone number.");
      return;
    }

    if (form.items.length === 0 || form.items.some((item) => !item.name.trim())) {
      alert("Please add at least one item with a product or service name.");
      return;
    }

    if (form.items.some((item) => item.quantity <= 0)) {
      alert("Item quantity must be greater than zero.");
      return;
    }

    const oldInvoice = invoices.find((i) => i.id === editingId);

    const invoice = {
      id: editingId || Date.now(),
      number: invoiceNumber,
      customer: form.customer,
      email: form.email,
      phone: form.phone,
      address: form.address,
      date: form.date,
      dueDate: form.dueDate,
      tax: Number(form.tax),
      discount: Number(form.discount),
      discountType: form.discountType,
      notes: form.notes,
      items: form.items,
      subtotal: totals.subtotal,
      discountAmount: totals.discountAmount,
      taxAmount: totals.taxAmount,
      total: totals.total,
      status: status === "Draft" ? "Draft" : (oldInvoice?.status === "Paid" ? "Paid" : status),
      createdAt: oldInvoice?.createdAt || new Date().toISOString(),
    };

    setInvoices((prev) =>
      editingId
        ? prev.map((i) => i.id === editingId ? invoice : i)
        : [invoice, ...prev]
    );

    setEditingId(null);
    setShowPreview(false);
    setForm(blankForm);
    setView("All Invoices");
  };

  const editInvoice = (invoice) => {
    setEditingId(invoice.id);
    setForm({
      customer: invoice.customer,
      email: invoice.email,
      phone: invoice.phone,
      address: invoice.address,
      date: invoice.date,
      dueDate: invoice.dueDate,
      tax: invoice.tax,
      discount: invoice.discount,
      discountType: invoice.discountType,
      notes: invoice.notes,
      items: invoice.items,
    });
    setView("Create Invoice");
  };

  const updateStatus = (id, status) => {
    setInvoices((prev) =>
      prev.map((invoice) =>
        invoice.id === id ? { ...invoice, status } : invoice
      )
    );
  };

  const deleteInvoice = (id) => {
    if (window.confirm("Are you sure you want to delete this invoice?")) {
      setInvoices((prev) => prev.filter((i) => i.id !== id));
    }
  };

  const downloadPDF = (invoice) => {
    const doc = new jsPDF();
    const width = doc.internal.pageSize.getWidth();

    doc.setFillColor(20, 42, 76);
    doc.rect(0, 0, width, 42, "F");

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(23);
    doc.setFont("helvetica", "bold");
    doc.text(business.name || "Your Business", 15, 19);

    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.text(business.tagline || "", 15, 27);
    doc.text("INVOICE", width - 15, 19, { align: "right" });
    doc.text(invoice.number, width - 15, 27, { align: "right" });

    doc.setTextColor(35, 48, 68);
    doc.setFontSize(10);
    doc.text("FROM", 15, 55);
    doc.text(business.email || "", 15, 62);
    doc.text(business.phone || "", 15, 69);
    doc.text(business.address || "", 15, 76);

    doc.setFont("helvetica", "bold");
    doc.text("BILL TO", 110, 55);
    doc.setFont("helvetica", "normal");
    doc.text(invoice.customer, 110, 62);
    doc.text(invoice.email, 110, 69);
    doc.text(invoice.phone, 110, 76);
    doc.text(invoice.address || "", 110, 83);

    doc.setFont("helvetica", "bold");
    doc.text("Invoice Date:", 15, 97);
    doc.text("Due Date:", 110, 97);
    doc.setFont("helvetica", "normal");
    doc.text(dateFormat(invoice.date), 43, 97);
    doc.text(dateFormat(invoice.dueDate), 132, 97);

    autoTable(doc, {
      startY: 108,
      head: [["#", "Description", "Qty", "Unit Price", "Amount"]],
      body: invoice.items.map((item, index) => [
        index + 1,
        item.name,
        item.quantity,
        money(item.price),
        money(item.quantity * item.price),
      ]),
      theme: "grid",
      headStyles: {
        fillColor: [25, 57, 91],
        textColor: 255,
      },
      styles: { fontSize: 9, cellPadding: 4 },
    });

    let y = doc.lastAutoTable.finalY + 12;
    if (y > 245) {
      doc.addPage();
      y = 25;
    }

    doc.setFontSize(10);
    doc.text(`Subtotal: ${money(invoice.subtotal)}`, width - 15, y, { align: "right" });
    y += 8;
    doc.text(`Discount: -${money(invoice.discountAmount)}`, width - 15, y, { align: "right" });
    y += 8;
    doc.text(`GST (${invoice.tax}%): ${money(invoice.taxAmount)}`, width - 15, y, { align: "right" });
    y += 12;

    doc.setFillColor(226, 239, 238);
    doc.roundedRect(width - 88, y - 7, 73, 14, 2, 2, "F");
    doc.setFont("helvetica", "bold");
    doc.text(`Total: ${money(invoice.total)}`, width - 19, y + 2, { align: "right" });

    y += 25;
    doc.setFont("helvetica", "normal");
    doc.text(invoice.notes || "Thank you for your business!", 15, y);

    y += 13;
    if (business.upi) doc.text(`UPI: ${business.upi}`, 15, y);
    if (business.gstin) doc.text(`GSTIN: ${business.gstin}`, 15, y + 7);

    doc.save(`${invoice.number}.pdf`);
  };

  const exportCurrentPDF = () => {
    if (!form.customer.trim() || !form.email.trim() || !form.items.length) {
      alert("Please complete the customer and invoice details first.");
      return;
    }

    const previewInvoice = {
      number: invoiceNumber,
      ...form,
      subtotal: totals.subtotal,
      discountAmount: totals.discountAmount,
      taxAmount: totals.taxAmount,
      total: totals.total,
    };

    downloadPDF(previewInvoice);
  };

  const menu = [
    { name: "Dashboard", icon: LayoutDashboard },
    { name: "Create Invoice", icon: FilePlus2 },
    { name: "All Invoices", icon: Files },
    { name: "Customers", icon: Users },
    { name: "Analytics", icon: ChartNoAxesCombined },
  ];

  const statusClass = (status) => status.toLowerCase();

  const recentInvoices = invoices.slice(0, 5);

  const monthData = Array.from({ length: 6 }, (_, index) => {
    const date = new Date();
    date.setMonth(date.getMonth() - (5 - index));
    const month = date.toLocaleDateString("en-IN", { month: "short" });
    const total = invoices
      .filter((invoice) => {
        const d = new Date(invoice.date + "T00:00:00");
        return d.getMonth() === date.getMonth() &&
          d.getFullYear() === date.getFullYear() &&
          invoice.status === "Paid";
      })
      .reduce((sum, invoice) => sum + invoice.total, 0);
    return { month, total };
  });

  const maxRevenue = Math.max(...monthData.map((m) => m.total), 1);

  const StatCard = ({ title, value, icon: Icon, color, subtitle, change }) => (
    <div className="stat-card">
      <div className="stat-top">
        <div className={`stat-icon ${color}`}><Icon size={22} /></div>
        {change && <span className="stat-change"><ArrowUpRight size={14} /> {change}</span>}
      </div>
      <p>{title}</p>
      <h2>{value}</h2>
      <span className="stat-subtitle">{subtitle}</span>
    </div>
  );

  const InvoiceTable = ({ data }) => (
    <div className="table-container">
      <table className="data-table">
        <thead>
          <tr>
            <th>Invoice</th>
            <th>Customer</th>
            <th>Date</th>
            <th>Amount</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {data.map((invoice) => (
            <tr key={invoice.id}>
              <td><strong>{invoice.number}</strong></td>
              <td>
                <div className="table-customer">
                  <span className="avatar">{invoice.customer.charAt(0).toUpperCase()}</span>
                  <div>
                    <strong>{invoice.customer}</strong>
                    <small>{invoice.email}</small>
                  </div>
                </div>
              </td>
              <td>{dateFormat(invoice.date)}</td>
              <td><strong>{money(invoice.total)}</strong></td>
              <td>
                <span className={`status-badge ${statusClass(invoice.status)}`}>
                  {invoice.status === "Paid" ? <CheckCircle2 size={13} /> :
                    invoice.status === "Overdue" ? <AlertCircle size={13} /> :
                    <Clock3 size={13} />}
                  {invoice.status}
                </span>
              </td>
              <td>
                <div className="action-buttons">
                  <button title="Download PDF" onClick={() => downloadPDF(invoice)}><Download size={16} /></button>
                  <button title="Edit invoice" onClick={() => editInvoice(invoice)}><Pencil size={16} /></button>
                  <button title="Delete invoice" onClick={() => deleteInvoice(invoice.id)}><Trash2 size={16} /></button>
                  {invoice.status !== "Paid" && (
                    <button title="Mark as paid" onClick={() => updateStatus(invoice.id, "Paid")}><CheckCircle2 size={16} /></button>
                  )}
                </div>
              </td>
            </tr>
          ))}
          {data.length === 0 && (
            <tr><td colSpan="6" className="empty-state">
              <Receipt size={35} />
              <strong>No invoices found</strong>
              <span>Create your first invoice to get started.</span>
            </td></tr>
          )}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className={`app-shell ${dark ? "dark-mode" : ""}`}>
      <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`}>
        <div className="sidebar-brand">
          <div className="logo-mark"><Receipt size={23} /></div>
          <span>INVOXA</span>
          <button className="mobile-close" onClick={() => setSidebarOpen(false)}><X /></button>
        </div>

        <div className="workspace-label">WORKSPACE</div>
        <nav>
          {menu.map(({ name, icon: Icon }) => (
            <button
              key={name}
              className={`nav-link ${view === name ? "active" : ""}`}
              onClick={() => {
                if (name === "Create Invoice") openCreate();
                else setView(name);
                setSidebarOpen(false);
              }}
            >
              <Icon size={19} />
              <span>{name}</span>
              {name === "All Invoices" && invoices.length > 0 &&
                <small className="nav-count">{invoices.length}</small>}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="workspace-label">PREFERENCES</div>
          <button className={`nav-link ${view === "Settings" ? "active" : ""}`}
            onClick={() => { setView("Settings"); setSidebarOpen(false); }}>
            <Settings size={19} /><span>Settings</span>
          </button>

          <div className="sidebar-profile">
            <div className="profile-avatar">{business.name.charAt(0).toUpperCase()}</div>
            <div className="profile-info">
              <strong>{business.name}</strong>
              <small>Business account</small>
            </div>
            <button className="profile-edit" onClick={() => setView("Settings")}><ChevronDown size={16} /></button>
          </div>
        </div>
      </aside>

      {sidebarOpen && <div className="mobile-overlay" onClick={() => setSidebarOpen(false)} />}

      <main className="main-area">
        <header className="top-header">
          <div className="header-left">
            <button className="menu-toggle" onClick={() => setSidebarOpen(true)}><Menu /></button>
            <div>
              <span className="breadcrumb">Workspace / {view}</span>
              <h1>{view}</h1>
            </div>
          </div>

          <div className="header-actions">
            <div className="header-search">
              <Search size={17} />
              <input value={search} onChange={(e) => setSearch(e.target.value)}
                placeholder="Search invoices..." />
              <kbd>⌘ K</kbd>
            </div>
            <button className="icon-button" onClick={() => setDark(!dark)}
              title="Toggle theme">{dark ? <Sun size={19} /> : <Moon size={19} />}</button>
            <button className="icon-button notification-button" title="Notifications">
              <Bell size={19} />
              <i />
            </button>
            <div className="header-avatar">{business.name.charAt(0).toUpperCase()}</div>
          </div>
        </header>

        <div className="page-content">

          {view === "Dashboard" && (
            <>
              <div className="welcome-row">
                <div>
                  <h2>Welcome back! 👋</h2>
                  <p>Here's what's happening with your business today.</p>
                </div>
                <button className="primary-btn" onClick={openCreate}>
                  <Plus size={18} /> Create Invoice
                </button>
              </div>

              <div className="stats-grid">
                <StatCard title="Total Revenue" value={money(stats.revenue)}
                  icon={Wallet} color="teal" subtitle="From paid invoices" change="Revenue" />
                <StatCard title="Pending Payments" value={money(stats.pending)}
                  icon={Clock3} color="orange" subtitle={`${stats.pendingCount} invoices awaiting payment`} />
                <StatCard title="Overdue Amount" value={money(stats.overdue)}
                  icon={AlertCircle} color="red" subtitle={`${stats.overdueCount} overdue invoices`} />
                <StatCard title="Total Invoices" value={stats.count}
                  icon={FileText} color="purple" subtitle={`${stats.paidCount} successfully paid`} />
              </div>

              <div className="dashboard-grid">
                <section className="panel revenue-panel">
                  <div className="panel-heading">
                    <div><h3>Revenue Overview</h3><p>Paid invoice revenue · Last 6 months</p></div>
                    <span className="panel-tag"><TrendingUp size={14} /> Revenue</span>
                  </div>
                  <div className="chart-area">
                    {monthData.map((item) => (
                      <div className="chart-column" key={item.month}>
                        <div className="bar-track">
                          <div className="chart-bar"
                            style={{ height: `${Math.max(item.total / maxRevenue * 100, item.total ? 8 : 2)}%` }}
                            title={money(item.total)} />
                        </div>
                        <span>{item.month}</span>
                      </div>
                    ))}
                  </div>
                  <div className="chart-caption">
                    <span>Monthly revenue</span>
                    <strong>{money(stats.revenue)}</strong>
                  </div>
                </section>

                <section className="panel quick-panel">
                  <div className="panel-heading">
                    <div><h3>Quick Actions</h3><p>Manage your workflow</p></div>
                    <Sparkles size={20} className="quick-spark" />
                  </div>
                  <button className="quick-action" onClick={openCreate}>
                    <span className="quick-icon teal"><FilePlus2 /></span>
                    <span><strong>Create Invoice</strong><small>Generate a new invoice</small></span>
                    <ArrowUpRight size={18} />
                  </button>
                  <button className="quick-action" onClick={() => setView("All Invoices")}>
                    <span className="quick-icon purple"><Files /></span>
                    <span><strong>View Invoices</strong><small>Track your payments</small></span>
                    <ArrowUpRight size={18} />
                  </button>
                  <button className="quick-action" onClick={() => setView("Customers")}>
                    <span className="quick-icon orange"><Users /></span>
                    <span><strong>Customers</strong><small>Manage your clients</small></span>
                    <ArrowUpRight size={18} />
                  </button>
                  <button className="quick-action" onClick={() => setView("Settings")}>
                    <span className="quick-icon blue"><Settings /></span>
                    <span><strong>Business Settings</strong><small>Update business profile</small></span>
                    <ArrowUpRight size={18} />
                  </button>
                </section>
              </div>

              <section className="panel recent-panel">
                <div className="panel-heading">
                  <div><h3>Recent Invoices</h3><p>Your latest invoice activity</p></div>
                  <button className="text-btn" onClick={() => setView("All Invoices")}>View all <ArrowUpRight size={15} /></button>
                </div>
                <InvoiceTable data={recentInvoices} />
              </section>
            </>
          )}

          {view === "Create Invoice" && (
            <>
              <div className="welcome-row">
                <div>
                  <h2>{editingId ? "Edit Invoice" : "Create a new invoice"}</h2>
                  <p>Fill in the details below to prepare your invoice.</p>
                </div>
                <div className="invoice-number-pill"><FileText size={16} /> {invoiceNumber}</div>
              </div>

              <div className="create-layout">
                <div className="create-form">
                  <section className="panel form-panel">
                    <div className="form-section-title"><span>01</span><div><h3>Customer Information</h3><p>Who are you billing?</p></div></div>
                    <div className="form-grid">
                      <label>Customer Name *
                        <input value={form.customer} onChange={(e) => updateForm("customer", e.target.value)} placeholder="Enter customer name" />
                      </label>
                      <label>Email Address *
                        <input type="email" value={form.email} onChange={(e) => updateForm("email", e.target.value)} placeholder="customer@email.com" />
                      </label>
                      <label>Phone Number *
                        <input value={form.phone} onChange={(e) => updateForm("phone", e.target.value)} placeholder="+91 98765 43210" />
                      </label>
                      <label>Billing Address
                        <textarea rows="2" value={form.address} onChange={(e) => updateForm("address", e.target.value)} placeholder="Customer address" />
                      </label>
                    </div>
                  </section>

                  <section className="panel form-panel">
                    <div className="form-section-title"><span>02</span><div><h3>Invoice Details</h3><p>Set invoice and payment dates.</p></div></div>
                    <div className="form-grid">
                      <label>Invoice Date
                        <input type="date" value={form.date} onChange={(e) => updateForm("date", e.target.value)} />
                      </label>
                      <label>Due Date
                        <input type="date" value={form.dueDate} onChange={(e) => updateForm("dueDate", e.target.value)} />
                      </label>
                    </div>
                  </section>

                  <section className="panel form-panel">
                    <div className="form-section-title"><span>03</span><div><h3>Products & Services</h3><p>Add everything you are billing for.</p></div></div>
                    <div className="item-editor">
                      <div className="item-editor-head"><span>DESCRIPTION</span><span>QTY</span><span>PRICE (₹)</span><span>AMOUNT</span><span /></div>
                      {form.items.map((item) => (
                        <div className="item-editor-row" key={item.id}>
                          <input value={item.name} onChange={(e) => updateItem(item.id, "name", e.target.value)} placeholder="Product or service" />
                          <input type="number" min="1" value={item.quantity} onChange={(e) => updateItem(item.id, "quantity", e.target.value)} />
                          <input type="number" min="0" value={item.price} onChange={(e) => updateItem(item.id, "price", e.target.value)} />
                          <strong>{money(item.quantity * item.price)}</strong>
                          <div className="item-actions">
                            <button title="Duplicate item" onClick={() => duplicateItem(item)}><Copy size={15} /></button>
                            <button title="Remove item" onClick={() => removeItem(item.id)}><Trash2 size={15} /></button>
                          </div>
                        </div>
                      ))}
                    </div>
                    <button className="add-line-btn" onClick={addItem}><Plus size={16} /> Add another item</button>
                  </section>

                  <section className="panel form-panel">
                    <div className="form-section-title"><span>04</span><div><h3>Tax & Discount</h3><p>Configure the final invoice amount.</p></div></div>
                    <div className="form-grid">
                      <label>GST Rate
                        <select value={form.tax} onChange={(e) => updateForm("tax", Number(e.target.value))}>
                          <option value="0">0%</option><option value="5">5%</option>
                          <option value="12">12%</option><option value="18">18%</option>
                          <option value="28">28%</option>
                        </select>
                      </label>
                      <label>Discount Type
                        <select value={form.discountType} onChange={(e) => updateForm("discountType", e.target.value)}>
                          <option value="percent">Percentage (%)</option>
                          <option value="fixed">Fixed Amount (₹)</option>
                        </select>
                      </label>
                      <label>Discount Value
                        <input type="number" min="0" value={form.discount} onChange={(e) => updateForm("discount", e.target.value)} placeholder="0" />
                      </label>
                    </div>
                    <div className="totals-breakdown">
                      <div><span>Subtotal</span><strong>{money(totals.subtotal)}</strong></div>
                      <div><span>Discount</span><strong className="discount-value">− {money(totals.discountAmount)}</strong></div>
                      <div><span>GST ({form.tax}%)</span><strong>{money(totals.taxAmount)}</strong></div>
                      <div className="final-total"><span>Grand Total</span><strong>{money(totals.total)}</strong></div>
                    </div>
                  </section>

                  <section className="panel form-panel">
                    <div className="form-section-title"><span>05</span><div><h3>Additional Notes</h3><p>Include a personal message or payment instructions.</p></div></div>
                    <label className="full-label">Invoice Notes
                      <textarea rows="3" value={form.notes} onChange={(e) => updateForm("notes", e.target.value)} placeholder="Thank you for your business..." />
                    </label>
                  </section>

                  <div className="form-actions">
                    <button className="secondary-btn" onClick={resetForm}>Cancel</button>
                    <button className="secondary-btn" onClick={() => saveInvoice("Draft")}><Save size={17} /> Save Draft</button>
                    <button className="primary-btn" onClick={() => saveInvoice("Pending")}><CheckCircle2 size={17} /> Save Invoice</button>
                  </div>
                </div>

                <aside className="preview-side">
                  <div className="preview-side-head">
                    <div><h3>Live Summary</h3><p>Updates as you type</p></div>
                    <Eye size={20} />
                  </div>
                  <div className="mini-invoice">
                    <div className="mini-invoice-brand"><div className="mini-logo"><Receipt size={19} /></div><div><strong>{business.name}</strong><small>{business.tagline}</small></div></div>
                    <h2>INVOICE</h2>
                    <span className="mini-invoice-number">{invoiceNumber}</span>
                    <div className="mini-divider" />
                    <small>BILL TO</small>
                    <strong>{form.customer || "Customer Name"}</strong>
                    <span>{form.email || "customer@email.com"}</span>
                    <div className="mini-divider" />
                    <div className="mini-lines">
                      {form.items.map((item) => (
                        <div key={item.id}><span>{item.name || "New item"} × {item.quantity}</span><strong>{money(item.price * item.quantity)}</strong></div>
                      ))}
                    </div>
                    <div className="mini-divider" />
                    <div className="mini-total"><span>Total</span><strong>{money(totals.total)}</strong></div>
                  </div>
                  <button className="secondary-btn preview-download" onClick={exportCurrentPDF}><Download size={17} /> Download PDF Preview</button>
                  <div className="preview-tip"><Sparkles size={18} /><span><strong>Pro tip</strong> Complete your business profile in Settings to personalize every invoice.</span></div>
                </aside>
              </div>
            </>
          )}

          {view === "All Invoices" && (
            <>
              <div className="welcome-row">
                <div><h2>Invoice Management</h2><p>Manage, track and organize all your invoices.</p></div>
                <button className="primary-btn" onClick={openCreate}><Plus size={18} /> New Invoice</button>
              </div>
              <div className="stats-grid compact-stats">
                <StatCard title="All Invoices" value={invoices.length} icon={Files} color="purple" subtitle="Total created" />
                <StatCard title="Paid" value={stats.paidCount} icon={CheckCircle2} color="teal" subtitle={money(stats.revenue)} />
                <StatCard title="Pending" value={stats.pendingCount} icon={Clock3} color="orange" subtitle={money(stats.pending)} />
                <StatCard title="Overdue" value={stats.overdueCount} icon={AlertCircle} color="red" subtitle={money(stats.overdue)} />
              </div>
              <section className="panel recent-panel">
                <div className="panel-heading invoice-list-heading">
                  <div><h3>All Invoices</h3><p>{filteredInvoices.length} invoice records</p></div>
                  <div className="filter-controls">
                    <div className="search-control"><Search size={16} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search invoices..." /></div>
                    <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                      <option>All</option><option>Draft</option><option>Pending</option><option>Paid</option><option>Overdue</option>
                    </select>
                  </div>
                </div>
                <InvoiceTable data={filteredInvoices} />
              </section>
            </>
          )}

          {view === "Customers" && (
            <>
              <div className="welcome-row">
                <div><h2>Your Customers</h2><p>People and businesses you've invoiced.</p></div>
                <span className="customer-count">{customers.length} Customers</span>
              </div>
              <div className="customer-grid-cards">
                {customers.map((customer) => (
                  <div className="panel customer-card" key={customer.email || customer.name}>
                    <div className="customer-card-top">
                      <div className="customer-avatar">{customer.name.charAt(0).toUpperCase()}</div>
                      <span className="customer-invoice-count">{customer.count} invoices</span>
                    </div>
                    <h3>{customer.name}</h3>
                    <p><Mail size={15} /> {customer.email}</p>
                    <p><Phone size={15} /> {customer.phone}</p>
                    <p><MapPin size={15} /> {customer.address || "Address not provided"}</p>
                    <div className="customer-spent"><span>Total invoiced</span><strong>{money(customer.total)}</strong></div>
                  </div>
                ))}
                {customers.length === 0 && <div className="panel empty-customers"><Users size={40} /><h3>No customers yet</h3><p>Customers will appear here after you create invoices.</p><button className="primary-btn" onClick={openCreate}><Plus size={17} /> Create Invoice</button></div>}
              </div>
            </>
          )}

          {view === "Analytics" && (
            <>
              <div className="welcome-row"><div><h2>Business Analytics</h2><p>Understand your invoice and payment performance.</p></div></div>
              <div className="stats-grid">
                <StatCard title="Collected Revenue" value={money(stats.revenue)} icon={Wallet} color="teal" subtitle="Successfully paid invoices" />
                <StatCard title="Outstanding" value={money(stats.pending + stats.overdue)} icon={IndianRupee} color="orange" subtitle="Pending + overdue" />
                <StatCard title="Average Invoice" value={money(invoices.length ? invoices.reduce((s, i) => s + i.total, 0) / invoices.length : 0)} icon={Receipt} color="purple" subtitle="Average invoice value" />
                <StatCard title="Collection Rate" value={`${invoices.length ? Math.round(stats.paidCount / invoices.length * 100) : 0}%`} icon={TrendingUp} color="blue" subtitle="Paid invoice percentage" />
              </div>
              <div className="dashboard-grid">
                <section className="panel revenue-panel">
                  <div className="panel-heading"><div><h3>Monthly Revenue</h3><p>Revenue from paid invoices</p></div></div>
                  <div className="chart-area analytics-chart">
                    {monthData.map((item) => (
                      <div className="chart-column" key={item.month}>
                        <div className="chart-value">{item.total > 0 ? money(item.total) : "—"}</div>
                        <div className="bar-track"><div className="chart-bar" style={{ height: `${Math.max(item.total / maxRevenue * 100, item.total ? 8 : 2)}%` }} /></div>
                        <span>{item.month}</span>
                      </div>
                    ))}
                  </div>
                </section>
                <section className="panel status-panel">
                  <div className="panel-heading"><div><h3>Invoice Status</h3><p>Current invoice distribution</p></div></div>
                  {["Paid", "Pending", "Overdue", "Draft"].map((status) => {
                    const count = invoices.filter((i) => i.status === status).length;
                    const percentage = invoices.length ? count / invoices.length * 100 : 0;
                    return <div className="status-progress" key={status}>
                      <div><span>{status}</span><strong>{count}</strong></div>
                      <div className="progress-track"><div className={`progress-fill ${statusClass(status)}`} style={{ width: `${percentage}%` }} /></div>
                    </div>;
                  })}
                </section>
              </div>
              <section className="panel recent-panel">
                <div className="panel-heading"><div><h3>Top Customers</h3><p>Ranked by total invoice value</p></div></div>
                <div className="top-customers">
                  {[...customers].sort((a, b) => b.total - a.total).slice(0, 5).map((customer, index) => (
                    <div className="top-customer-row" key={customer.email || customer.name}>
                      <span className="rank-number">{index + 1}</span>
                      <div className="customer-avatar">{customer.name.charAt(0).toUpperCase()}</div>
                      <div className="top-customer-info"><strong>{customer.name}</strong><small>{customer.count} invoices</small></div>
                      <strong>{money(customer.total)}</strong>
                    </div>
                  ))}
                  {customers.length === 0 && <p className="no-data">Create invoices to see customer analytics.</p>}
                </div>
              </section>
            </>
          )}

          {view === "Settings" && (
            <>
              <div className="welcome-row"><div><h2>Business Settings</h2><p>Customize the details that appear on your invoices.</p></div><span className="saved-label"><CheckCircle2 size={15} /> Auto-saved</span></div>
              <div className="settings-layout">
                <section className="panel settings-panel">
                  <div className="settings-title"><div className="settings-icon"><Building2 /></div><div><h3>Business Profile</h3><p>Your company information and branding.</p></div></div>
                  <div className="form-grid">
                    <label>Business Name
                      <input value={business.name} onChange={(e) => setBusiness({ ...business, name: e.target.value })} placeholder="Your business name" />
                    </label>
                    <label>Tagline
                      <input value={business.tagline} onChange={(e) => setBusiness({ ...business, tagline: e.target.value })} placeholder="Your business tagline" />
                    </label>
                    <label>Business Email
                      <input type="email" value={business.email} onChange={(e) => setBusiness({ ...business, email: e.target.value })} />
                    </label>
                    <label>Phone Number
                      <input value={business.phone} onChange={(e) => setBusiness({ ...business, phone: e.target.value })} />
                    </label>
                    <label className="full-label">Business Address
                      <textarea rows="2" value={business.address} onChange={(e) => setBusiness({ ...business, address: e.target.value })} />
                    </label>
                    <label>GSTIN
                      <input value={business.gstin} onChange={(e) => setBusiness({ ...business, gstin: e.target.value })} placeholder="GST identification number" />
                    </label>
                    <label>UPI ID
                      <input value={business.upi} onChange={(e) => setBusiness({ ...business, upi: e.target.value })} placeholder="business@upi" />
                    </label>
                  </div>
                </section>
                <section className="panel settings-panel">
                  <div className="settings-title"><div className="settings-icon"><CreditCard /></div><div><h3>Bank & Payment Details</h3><p>Payment information for your customers.</p></div></div>
                  <div className="form-grid">
                    <label>Bank Name
                      <input value={business.bank} onChange={(e) => setBusiness({ ...business, bank: e.target.value })} placeholder="Bank name" />
                    </label>
                    <label>Account Number
                      <input value={business.account} onChange={(e) => setBusiness({ ...business, account: e.target.value })} placeholder="Account number" />
                    </label>
                    <label>IFSC Code
                      <input value={business.ifsc} onChange={(e) => setBusiness({ ...business, ifsc: e.target.value })} placeholder="IFSC code" />
                    </label>
                  </div>
                </section>
                <section className="panel settings-panel">
                  <div className="settings-title"><div className="settings-icon"><Moon /></div><div><h3>Appearance</h3><p>Choose your preferred interface theme.</p></div></div>
                  <div className="theme-setting">
                    <div><strong>Dark Mode</strong><small>Switch between light and dark appearance.</small></div>
                    <button className={`theme-switch ${dark ? "on" : ""}`} onClick={() => setDark(!dark)}><span /></button>
                  </div>
                </section>
              </div>
            </>
          )}

        </div>
      </main>
    </div>
  );
}

export default App;
