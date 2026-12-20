const express = require('express');
const Project = require('../models/Project');
const Task = require('../models/Task');
const Client = require('../models/Client');
const Lead = require('../models/Lead');
const User = require('../models/User');
const Attendance = require('../models/Attendance');
const Invoice = require('../models/Invoice');
const Expense = require('../models/Expense');
const Payroll = require('../models/Payroll');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();
router.use(protect);
router.use(authorize('admin', 'manager'));

const OPEN_TASK = ['todo', 'in-progress', 'hold'];
const LEAD_ORDER = ['new', 'contacted', 'qualified', 'proposal', 'won', 'lost'];

const countBy = (list, pick) =>
  list.reduce((acc, item) => {
    const key = pick(item);
    if (key === undefined || key === null || key === '') return acc;
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});

const topEntries = (obj, limit) =>
  Object.entries(obj)
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, limit);

const monthKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
const pct = (num, den) => (den > 0 ? Math.round((num / den) * 1000) / 10 : 0);

// One consolidated payload for the Analysis Reports page.
router.get('/overview', async (req, res) => {
  try {
    const isAdmin = req.user.role === 'admin';
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const nextMonthStart = new Date(now.getFullYear(), now.getMonth() + 1, 1);

    // Last 6 months (oldest first)
    const months = [];
    for (let i = 5; i >= 0; i -= 1) {
      const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({
        key: monthKey(start),
        label: start.toLocaleDateString('en-US', { month: 'short' }),
        start,
        end: new Date(start.getFullYear(), start.getMonth() + 1, 1),
      });
    }

    // Managers only see their own team; admins see everyone.
    const userFilter = isAdmin ? {} : { manager: req.user._id };

    const [projects, tasks, clients, leads, users] = await Promise.all([
      Project.find().lean(),
      Task.find().select('project status priority deadline assignedTo').lean(),
      Client.find().lean(),
      Lead.find().lean(),
      User.find({ isActive: true, ...userFilter }).select('name role department designation').lean(),
    ]);

    const userIds = users.map((u) => u._id);
    const [attendance, invoices, expenses, payrolls] = await Promise.all([
      Attendance.find({ date: { $gte: monthStart, $lt: nextMonthStart }, employee: { $in: userIds } })
        .select('employee status')
        .lean(),
      isAdmin ? Invoice.find() : Promise.resolve([]),
      isAdmin ? Expense.find().select('amount category date').lean() : Promise.resolve([]),
      isAdmin ? Payroll.find({ month: monthKey(now) }) : Promise.resolve([]),
    ]);

    // ---------- Tasks (shared) ----------
    const tasksByStatus = countBy(tasks, (t) => t.status);
    const tasksByPriority = countBy(tasks, (t) => t.priority);
    const isOverdueTask = (t) => OPEN_TASK.includes(t.status) && t.deadline && new Date(t.deadline) < now;
    const overdueTasks = tasks.filter(isOverdueTask).length;

    // ---------- Projects ----------
    const tasksByProject = {};
    tasks.forEach((t) => {
      const key = String(t.project);
      if (!tasksByProject[key]) tasksByProject[key] = { total: 0, delivered: 0, cancelled: 0 };
      tasksByProject[key].total += 1;
      if (t.status === 'delivered') tasksByProject[key].delivered += 1;
      if (t.status === 'cancelled') tasksByProject[key].cancelled += 1;
    });
    const isProjectOverdue = (p) =>
      p.targetEndDate && new Date(p.targetEndDate) < now && ['planning', 'active', 'on-hold'].includes(p.status);

    let milestonesDone = 0;
    let milestonesTotal = 0;
    const projectRows = projects.map((p) => {
      const t = tasksByProject[String(p._id)] || { total: 0, delivered: 0, cancelled: 0 };
      const counted = t.total - t.cancelled;
      const ms = p.milestones || [];
      const msDone = ms.filter((m) => m.status === 'completed').length;
      milestonesDone += msDone;
      milestonesTotal += ms.length;
      return {
        id: p._id,
        name: p.name,
        client: p.client || '',
        status: p.status,
        tasks: t.total,
        delivered: t.delivered,
        progress: pct(t.delivered, counted),
        milestonesDone: msDone,
        milestonesTotal: ms.length,
        targetEndDate: p.targetEndDate || null,
        overdue: !!isProjectOverdue(p),
      };
    });
    const statusRank = { active: 0, planning: 1, 'on-hold': 2, completed: 3, cancelled: 4 };
    projectRows.sort((a, b) => (statusRank[a.status] ?? 9) - (statusRank[b.status] ?? 9) || b.tasks - a.tasks);
    const activeRows = projectRows.filter((p) => ['active', 'planning', 'on-hold'].includes(p.status));
    const avgProgress = activeRows.length
      ? Math.round(activeRows.reduce((s, p) => s + p.progress, 0) / activeRows.length)
      : 0;

    // ---------- Clients & CRM ----------
    const projectCountByClient = {};
    projects.forEach((p) => {
      const key = (p.client || '').trim().toLowerCase();
      if (key) projectCountByClient[key] = (projectCountByClient[key] || 0) + 1;
    });
    const invoiceByClient = {};
    invoices.forEach((inv) => {
      const key = String(inv.client);
      if (!invoiceByClient[key]) invoiceByClient[key] = { invoiced: 0, paid: 0, outstanding: 0 };
      if (inv.status === 'paid') invoiceByClient[key].paid += inv.total;
      if (['sent', 'paid', 'overdue'].includes(inv.status)) invoiceByClient[key].invoiced += inv.total;
      if (['sent', 'overdue'].includes(inv.status)) invoiceByClient[key].outstanding += inv.total;
    });
    const clientRows = clients
      .map((c) => {
        const projectCount =
          projectCountByClient[(c.name || '').trim().toLowerCase()] ||
          projectCountByClient[(c.company || '').trim().toLowerCase()] ||
          0;
        const money = invoiceByClient[String(c._id)] || { invoiced: 0, paid: 0, outstanding: 0 };
        return {
          id: c._id,
          name: c.name,
          company: c.company || '',
          status: c.status,
          projects: projectCount,
          ...(isAdmin ? money : {}),
        };
      })
      .sort((a, b) => (isAdmin ? b.paid - a.paid || b.projects - a.projects : b.projects - a.projects))
      .slice(0, 6);

    const leadsByStatus = countBy(leads, (l) => l.status);
    const won = leadsByStatus.won || 0;
    const lost = leadsByStatus.lost || 0;
    const openLeads = leads.filter((l) => !['won', 'lost'].includes(l.status));

    // ---------- Employees ----------
    const attCounts = countBy(attendance, (a) => a.status);
    const workingMarks =
      (attCounts.present || 0) + (attCounts.late || 0) + (attCounts['half-day'] || 0) + (attCounts.absent || 0);
    const presentMarks = (attCounts.present || 0) + (attCounts.late || 0) + (attCounts['half-day'] || 0);

    const perEmployee = {};
    tasks.forEach((t) => {
      const key = String(t.assignedTo);
      if (!perEmployee[key]) perEmployee[key] = { assigned: 0, delivered: 0, open: 0, overdue: 0 };
      perEmployee[key].assigned += 1;
      if (t.status === 'delivered') perEmployee[key].delivered += 1;
      if (OPEN_TASK.includes(t.status)) perEmployee[key].open += 1;
      if (isOverdueTask(t)) perEmployee[key].overdue += 1;
    });
    const employeeRows = users
      .map((u) => {
        const s = perEmployee[String(u._id)] || { assigned: 0, delivered: 0, open: 0, overdue: 0 };
        const counted = s.assigned;
        return {
          id: u._id,
          name: u.name,
          role: u.role,
          designation: u.designation || '',
          ...s,
          completionRate: pct(s.delivered, counted),
        };
      })
      .filter((e) => e.assigned > 0)
      .sort((a, b) => b.delivered - a.delivered || b.completionRate - a.completionRate)
      .slice(0, 8);

    // ---------- Finance (admin only) ----------
    let finance = null;
    if (isAdmin) {
      const billed = invoices.filter((i) => ['sent', 'paid', 'overdue'].includes(i.status));
      const paidInv = invoices.filter((i) => i.status === 'paid');
      const outstandingInv = invoices.filter((i) => ['sent', 'overdue'].includes(i.status));
      const overdueInv = invoices.filter(
        (i) => i.status === 'overdue' || (i.status === 'sent' && i.dueDate && new Date(i.dueDate) < now)
      );
      const sum = (list, pick) => list.reduce((s, i) => s + pick(i), 0);

      const series = months.map((m) => {
        const revenue = sum(
          paidInv.filter((i) => i.paidDate && new Date(i.paidDate) >= m.start && new Date(i.paidDate) < m.end),
          (i) => i.total
        );
        const spend = sum(
          expenses.filter((e) => new Date(e.date) >= m.start && new Date(e.date) < m.end),
          (e) => e.amount
        );
        return { key: m.key, label: m.label, revenue, expenses: spend, net: revenue - spend };
      });

      const expenseByCategory = {};
      expenses.forEach((e) => {
        expenseByCategory[e.category] = (expenseByCategory[e.category] || 0) + e.amount;
      });

      const billedTotal = sum(billed, (i) => i.total);
      const paidTotal = sum(paidInv, (i) => i.total);

      finance = {
        series,
        revenue6m: sum(series, (s) => s.revenue),
        expenses6m: sum(series, (s) => s.expenses),
        net6m: sum(series, (s) => s.net),
        thisMonth: series[series.length - 1],
        invoices: {
          byStatus: countBy(invoices, (i) => i.status),
          billedTotal,
          paidTotal,
          outstandingTotal: sum(outstandingInv, (i) => i.total),
          overdueTotal: sum(overdueInv, (i) => i.total),
          overdueCount: overdueInv.length,
          collectionRate: pct(paidTotal, billedTotal),
        },
        expenseByCategory: Object.entries(expenseByCategory)
          .map(([label, value]) => ({ label, value }))
          .sort((a, b) => b.value - a.value)
          .slice(0, 6),
        payroll: {
          month: monthKey(now),
          employees: payrolls.length,
          total: sum(payrolls, (p) => p.netPay),
          paid: sum(payrolls.filter((p) => p.status === 'paid'), (p) => p.netPay),
          pending: sum(payrolls.filter((p) => p.status !== 'paid'), (p) => p.netPay),
        },
      };
    }

    res.json({
      generatedAt: now.toISOString(),
      scope: isAdmin ? 'company' : 'team',
      financeVisible: isAdmin,
      tasks: {
        total: tasks.length,
        byStatus: tasksByStatus,
        byPriority: tasksByPriority,
        overdue: overdueTasks,
        completionRate: pct(tasksByStatus.delivered || 0, tasks.length - (tasksByStatus.cancelled || 0)),
      },
      projects: {
        total: projects.length,
        byStatus: countBy(projects, (p) => p.status),
        overdue: projectRows.filter((p) => p.overdue).length,
        avgProgress,
        milestones: { done: milestonesDone, total: milestonesTotal },
        rows: projectRows.slice(0, 8),
      },
      clients: {
        total: clients.length,
        active: clients.filter((c) => c.status === 'active').length,
        inactive: clients.filter((c) => c.status !== 'active').length,
        newThisMonth: clients.filter((c) => new Date(c.createdAt) >= monthStart).length,
        byIndustry: topEntries(countBy(clients, (c) => (c.industry || '').trim() || 'Unspecified'), 5),
        top: clientRows,
        leads: {
          total: leads.length,
          funnel: LEAD_ORDER.map((status) => ({ status, count: leadsByStatus[status] || 0 })),
          conversionRate: pct(won, won + lost),
          openCount: openLeads.length,
          pipelineValue: openLeads.reduce((s, l) => s + (l.estimatedValue || 0), 0),
          wonValue: leads.filter((l) => l.status === 'won').reduce((s, l) => s + (l.estimatedValue || 0), 0),
          bySource: topEntries(countBy(leads, (l) => l.source), 5),
        },
      },
      employees: {
        headcount: users.length,
        byRole: countBy(users, (u) => u.role),
        byDepartment: topEntries(countBy(users, (u) => (u.department || '').trim() || 'Unassigned'), 6),
        attendance: {
          month: monthKey(now),
          counts: attCounts,
          rate: pct(presentMarks, workingMarks),
          marked: attendance.length,
        },
        top: employeeRows,
      },
      finance,
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to build analysis report', error: err.message });
  }
});

module.exports = router;
