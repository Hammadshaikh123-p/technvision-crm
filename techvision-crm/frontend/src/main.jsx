
import React, { useState, useEffect } from 'react';
import { ClerkProvider, SignIn, useAuth, useUser, useClerk } from '@clerk/react'
import { createRoot } from 'react-dom/client';
import './style.css';
import './technvision-theme.css';
import './technvision-layout-fix.css';
import techvisionLogo from './assets/techvision-logo.webp';

// All CRM routes are mounted under /api on the backend.
// Accept either a server origin or an environment URL already ending in /api.
const API_URL = `${(import.meta.env.VITE_API_URL || 'https://technvision-crm-api.vercel.app').replace(/\/+$/, '').replace(/\/api$/, '')}/api`;

function App() {
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const { user: clerkUser } = useUser();
  const { signOut, openUserProfile } = useClerk();
  const [auth, setAuth] = useState(null);

  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(true);

  // Clerk signs in the user. The CRM backend resolves their MongoDB role.
  useEffect(() => {
    let cancelled = false;
    if (!isLoaded) return;
    if (!isSignedIn || !clerkUser) {
      setAuth(null);
      setAuthError('');
      setAuthLoading(false);
      return;
    }

    setAuthLoading(true);
    setAuthError('');
    (async () => {
      try {
        const token = await getToken();
        if (!token) throw new Error('Clerk session token is missing. Sign in again.');
        const response = await fetch(`${API_URL}/profile`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.message || `Profile API failed (${response.status})`);
        const crmUser = data.user || data;
        if (!crmUser || !['admin', 'manager', 'employee'].includes(crmUser.role)) {
          throw new Error('CRM user or role was not found. Check Clerk ID mapping in MongoDB.');
        }
        if (!cancelled) {
          setAuth({ user: crmUser });
          setAuthError('');
        }
      } catch (error) {
        if (!cancelled) {
          setAuth(null);
          setAuthError(error.message);
        }
      } finally {
        if (!cancelled) setAuthLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [isLoaded, isSignedIn, clerkUser?.id, getToken]);

  const [profile, setProfile] = useState(null);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [profileForm, setProfileForm] = useState({ name: '', email: '', phone: '', avatarUrl: '' });
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileMessage, setProfileMessage] = useState('');

  async function loadProfile() {
    try {
      const data = await request('/profile');
      const user = data.user || data;
      setProfile(user);
      setProfileForm({ name: user.name || '', email: user.email || '', phone: user.phone || '', avatarUrl: user.avatarUrl || '' });
    } catch (error) { setProfileMessage(error.message); }
  }

  async function saveProfile(e) {
    e.preventDefault();
    setProfileBusy(true);
    setProfileMessage('');
    try {
      const data = await request('/profile', 'PATCH', profileForm);
      const updatedUser = data.user || data;
      setProfile(updatedUser);
      setAuth(prev => ({ ...prev, user: { ...prev.user, ...updatedUser } }));
      setProfileMessage('Profile updated successfully');
    } catch (error) { setProfileMessage(error.message); }
    finally { setProfileBusy(false); }
  }

  async function logout() {
    await signOut();
    setAuth(null);
    setProfile(null);
    setProfileMenuOpen(false);
    setPage('dashboard');
    setProfileMessage('');
    setMessage('');
  }

  const [page, setPage] = useState('dashboard');
  const [message, setMessage] = useState('');

  const [dashboard, setDashboard] = useState(null);
  const [dashboardLoading, setDashboardLoading] = useState(false);
  const [dashboardError, setDashboardError] = useState('');

  async function loadDashboard() {
    setDashboardLoading(true);
    setDashboardError('');
    try {
      const data = await request('/dashboard');
      setDashboard(data);
    } catch (error) {
      setDashboardError(error.message);
    } finally {
      setDashboardLoading(false);
    }
  }

  const dashboardMoney = (value, currency) =>
    `${currency} ${Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
  const readableStatus = value => String(value || 'unknown').replaceAll('_', ' ').replace(/\b\w/g, letter => letter.toUpperCase());


  const [clients, setClients] = useState([]);
  const [clientName, setClientName] = useState('');
  const [company, setCompany] = useState('');

  const [leads, setLeads] = useState([]);
  const [leadForm, setLeadForm] = useState({
    firstName: '',
    lastName: '',
    companyName: '',
    email: '',
    phone: '',
    status: 'new',
    rating: 'warm',
    source: 'website',
    description: ''
  });

  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const emptyProject = {
    projectName: '', clientId: '', description: '', projectType: 'website',
    budget: '0', currency: 'PKR', startDate: '', deadline: '',
    status: 'planning', progress: '0'
  };
  const [projects, setProjects] = useState([]);
  const [projectForm, setProjectForm] = useState(emptyProject);
  const [editingProjectId, setEditingProjectId] = useState(null);
  const [projectStatusFilter, setProjectStatusFilter] = useState('');

  const emptyTask = {
    title: '', description: '', projectId: '', assignedTo: '',
    priority: 'medium', status: 'todo', dueDate: ''
  };
  const [tasks, setTasks] = useState([]);
  const [taskForm, setTaskForm] = useState(emptyTask);
  const [editingTaskId, setEditingTaskId] = useState(null);
  const [taskStatusFilter, setTaskStatusFilter] = useState('');
  const [taskProjectFilter, setTaskProjectFilter] = useState('');

  const emptyEmployee = {
    name: '', email: '', phone: '', department: 'development',
    designation: '', salary: '0', joiningDate: '', status: 'active'
  };
  const [employees, setEmployees] = useState([]);
  const [employeeForm, setEmployeeForm] = useState(emptyEmployee);
  const [editingEmployeeId, setEditingEmployeeId] = useState(null);


  // Teams Management
  const emptyTeam = { name: '', description: '', leaderId: '', members: [] };
  const [teams, setTeams] = useState([]);
  const [teamForm, setTeamForm] = useState(emptyTeam);
  const [editingTeamId, setEditingTeamId] = useState(null);
  const [teamBusy, setTeamBusy] = useState(false);
  const [teamMessage, setTeamMessage] = useState('');

  async function loadTeams() {
    try {
      const data = await request('/teams');
      setTeams(Array.isArray(data) ? data : data.teams || []);
    } catch (error) { setTeamMessage(error.message); }
  }

  function resetTeam() {
    setEditingTeamId(null);
    setTeamForm({ ...emptyTeam, members: [] });
  }

  
async function saveTeam(e) {
  e.preventDefault();
  if (teamBusy) return;

  setTeamBusy(true);
  setTeamMessage('');

  try {
    const payload = {
      name: teamForm.name.trim(),
      description: teamForm.description,
      teamLeadId: teamForm.leaderId || null,
      memberIds: teamForm.members
    };

    if (editingTeamId) {
      await request(`/teams/${editingTeamId}`, 'PATCH', payload);
      setTeamMessage('Team updated successfully');
    } else {
      await request('/teams', 'POST', payload);
      setTeamMessage('Team created successfully');
    }

    resetTeam();
    await loadTeams();
  } catch (error) {
    setTeamMessage(error.message);
  } finally {
    setTeamBusy(false);
  }
}

function editTeam(team) {
  setEditingTeamId(team._id);

  setTeamForm({
    name: team.name || '',
    description: team.description || '',
    leaderId: team.teamLeadId?._id || team.teamLeadId || '',
    members: (team.memberIds || [])
      .map(member => member?._id || member)
      .filter(Boolean)
  });

  window.scrollTo({ top: 0, behavior: 'smooth' });
}


  async function deleteTeam(id) {
    if (!window.confirm('Delete this team?')) return;

    setTeamMessage('');
    try {
      await request(`/teams/${id}`, 'DELETE');
      if (editingTeamId === id) resetTeam();
      await loadTeams();
      setTeamMessage('Team deleted successfully');
    } catch (error) {
      setTeamMessage('Delete failed: ' + error.message);
      window.alert('Delete failed: ' + error.message);
    }
  }

  // Contacts Management
  const emptyContact = {
    firstName: '', lastName: '', email: '', phone: '', company: '',
    jobTitle: '', notes: '', status: 'active'
  };
  const [contacts, setContacts] = useState([]);
  const [contactForm, setContactForm] = useState({ ...emptyContact });
  const [editingContactId, setEditingContactId] = useState(null);
  const [contactSearch, setContactSearch] = useState('');
  const [contactStatusFilter, setContactStatusFilter] = useState('');
  const [contactBusy, setContactBusy] = useState(false);
  const [contactLoading, setContactLoading] = useState(false);
  const [contactMessage, setContactMessage] = useState('');

  async function loadContacts(searchValue = '', statusValue = '') {
    setContactLoading(true);
    setContactMessage('');
    try {
      const params = new URLSearchParams();
      if (searchValue.trim()) params.set('search', searchValue.trim());
      if (statusValue) params.set('status', statusValue);
      const query = params.toString();
      const data = await request('/contacts' + (query ? '?' + query : ''));
      setContacts(Array.isArray(data) ? data : []);
    } catch (error) {
      setContactMessage('Could not load contacts: ' + error.message);
    } finally {
      setContactLoading(false);
    }
  }

  function resetContact() {
    setEditingContactId(null);
    setContactForm({ ...emptyContact });
  }

  function editContact(contact) {
    setEditingContactId(contact._id);
    setContactForm({
      firstName: contact.firstName || '',
      lastName: contact.lastName || '',
      email: contact.email || '',
      phone: contact.phone || '',
      company: contact.company || '',
      jobTitle: contact.jobTitle || '',
      notes: contact.notes || '',
      status: contact.status || 'active'
    });
    setContactMessage('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function saveContact(e) {
    e.preventDefault();
    if (contactBusy) return;
    setContactBusy(true);
    setContactMessage('');
    try {
      const payload = {
        ...contactForm,
        firstName: contactForm.firstName.trim(),
        lastName: contactForm.lastName.trim(),
        email: contactForm.email.trim(),
        company: contactForm.company.trim()
      };
      if (!payload.firstName) throw new Error('First name is required');
      if (editingContactId) {
        await request(`/contacts/${editingContactId}`, 'PATCH', payload);
      } else {
        await request('/contacts', 'POST', payload);
      }
      const successMessage = editingContactId ? 'Contact updated successfully' : 'Contact added successfully';
      resetContact();
      await loadContacts(contactSearch, contactStatusFilter);
      setContactMessage(successMessage);
    } catch (error) {
      setContactMessage('Save failed: ' + error.message);
    } finally {
      setContactBusy(false);
    }
  }

  async function deleteContact(id) {
    if (!window.confirm('Delete this contact?')) return;
    setContactBusy(true);
    setContactMessage('');
    try {
      await request(`/contacts/${id}`, 'DELETE');
      if (editingContactId === id) resetContact();
      await loadContacts(contactSearch, contactStatusFilter);
      setContactMessage('Contact deleted successfully');
    } catch (error) {
      setContactMessage('Delete failed: ' + error.message);
    } finally {
      setContactBusy(false);
    }
  }

  // Employee Login Accounts
  const [userAccounts, setUserAccounts] = useState([]);
  const [accountForm, setAccountForm] = useState({
    employeeId: '',
    role: 'employee'
  });
  const [accountBusy, setAccountBusy] = useState(false);
  const [accountMessage, setAccountMessage] = useState('');

  async function loadUserAccounts() {
    try {
      const data = await request('/users');
      setUserAccounts(data);
    } catch (error) {
      setAccountMessage(error.message);
    }
  }

  async function createUserAccount(e) {
  e.preventDefault();
  if (accountBusy) return;

  setAccountBusy(true);
  setAccountMessage('');

  try {
    const data = await request('/users', 'POST', {
      employeeId: accountForm.employeeId,
      role: accountForm.role
    });

    setAccountMessage(
      data.message || 'Clerk invitation sent successfully'
    );

    setAccountForm({
      employeeId: '',
      role: 'employee'
    });

    await loadUserAccounts();
  } catch (error) {
    setAccountMessage(error.message);
  } finally {
    setAccountBusy(false);
  }
}


  async function loadEmployees() {
    try {
      setEmployees(await request('/employees'));
    } catch (error) { setMessage(error.message); }
  }

  function updateEmployee(field, value) {
    setEmployeeForm(prev => ({ ...prev, [field]: value }));
  }

  function resetEmployee() {
    setEditingEmployeeId(null);
    setEmployeeForm({ ...emptyEmployee });
  }

  async function saveEmployee(e) {
    e.preventDefault();
    try {
      const payload = {
        ...employeeForm,
        salary: Number(employeeForm.salary),
        joiningDate: employeeForm.joiningDate || null
      };
      if (editingEmployeeId) {
        await request(`/employees/${editingEmployeeId}`, 'PATCH', payload);
        setMessage('Employee updated successfully');
      } else {
        await request('/employees', 'POST', payload);
        setMessage('Employee added successfully');
      }
      resetEmployee();
      await loadEmployees();
    } catch (error) { setMessage(error.message); }
  }

  function editEmployee(employee) {
    setEditingEmployeeId(employee._id);
    setEmployeeForm({
      name: employee.name || '', email: employee.email || '',
      phone: employee.phone || '', department: employee.department || 'development',
      designation: employee.designation || '', salary: String(employee.salary ?? 0),
      joiningDate: employee.joiningDate?.slice(0, 10) || '',
      status: employee.status || 'active'
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function deleteEmployee(id) {
    if (!window.confirm('Delete this employee?')) return;
    try {
      await request(`/employees/${id}`, 'DELETE');
      if (editingEmployeeId === id) resetEmployee();
      await loadEmployees();
      setMessage('Employee deleted successfully');
    } catch (error) { setMessage(error.message); }
  }


  const blankInvoice = () => ({ clientId: '', projectId: '', issueDate: new Date().toISOString().slice(0,10), dueDate: '', currency: 'PKR', items: [{description:'',quantity:'1',rate:'0'}], discount:'0', taxRate:'0', notes:'' });
  const [invoices, setInvoices] = useState([]);
  const [invoiceForm, setInvoiceForm] = useState(blankInvoice);
  const [editingInvoiceId, setEditingInvoiceId] = useState(null);
  const [paymentInvoice, setPaymentInvoice] = useState(null);
  const [paymentForm, setPaymentForm] = useState({amount:'',method:'bank_transfer',reference:'',notes:'',paymentDate:new Date().toISOString().slice(0,10)});
  const money = (n, currency='PKR') => `${currency} ${Number(n || 0).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2})}`;
  const invoiceSubtotal = invoiceForm.items.reduce((sum,item)=>sum+(Number(item.quantity)||0)*(Number(item.rate)||0),0);
  const invoiceDiscount = Math.max(0,Number(invoiceForm.discount)||0);
  const invoiceTax = Math.max(0,invoiceSubtotal-invoiceDiscount)*(Number(invoiceForm.taxRate)||0)/100;
  const invoiceTotal = Math.max(0,invoiceSubtotal-invoiceDiscount)+invoiceTax;

  async function loadInvoices() {
    try { setInvoices(await request('/invoices')); }
    catch(error) { setMessage(error.message); }
  }
  function updateInvoice(field,value) { setInvoiceForm(prev=>({...prev,[field]:value})); }
  function updateInvoiceItem(index,field,value) { setInvoiceForm(prev=>({...prev,items:prev.items.map((item,i)=>i===index?{...item,[field]:value}:item)})); }
  function resetInvoice() { setEditingInvoiceId(null); setInvoiceForm(blankInvoice()); }
  async function saveInvoice(e) {
    e.preventDefault();
    try {
      const payload={...invoiceForm, projectId:invoiceForm.projectId||null, discount:Number(invoiceForm.discount),taxRate:Number(invoiceForm.taxRate),items:invoiceForm.items.map(item=>({description:item.description,quantity:Number(item.quantity),rate:Number(item.rate)}))};
      if(editingInvoiceId) { await request(`/invoices/${editingInvoiceId}`,'PATCH',payload); setMessage('Invoice updated successfully'); }
      else { await request('/invoices','POST',payload); setMessage('Invoice created successfully'); }
      resetInvoice(); await loadInvoices();
    } catch(error) { setMessage(error.message); }
  }
  function editInvoice(invoice) {
    setEditingInvoiceId(invoice._id);
    setInvoiceForm({clientId:invoice.clientId?._id||invoice.clientId||'',projectId:invoice.projectId?._id||invoice.projectId||'',issueDate:invoice.issueDate?.slice(0,10)||'',dueDate:invoice.dueDate?.slice(0,10)||'',currency:invoice.currency||'PKR',items:invoice.items.map(item=>({description:item.description,quantity:String(item.quantity),rate:String(item.rate)})),discount:String(invoice.discount??0),taxRate:String(invoice.taxRate??0),notes:invoice.notes||''});
    window.scrollTo({top:0,behavior:'smooth'});
  }
  async function deleteInvoice(id) {
    if(!window.confirm('Delete this invoice?')) return;
    try { await request(`/invoices/${id}`,'DELETE'); if(editingInvoiceId===id) resetInvoice(); await loadInvoices(); setMessage('Invoice deleted successfully'); }
    catch(error) { setMessage(error.message); }
  }
  async function recordPayment(e) {
    e.preventDefault();
    try { await request(`/invoices/${paymentInvoice._id}/payments`,'POST',{...paymentForm,amount:Number(paymentForm.amount)}); setPaymentInvoice(null); setPaymentForm({amount:'',method:'bank_transfer',reference:'',notes:'',paymentDate:new Date().toISOString().slice(0,10)}); await loadInvoices(); setMessage('Payment recorded successfully'); }
    catch(error) { setMessage(error.message); }
  }

  const currentUserId = auth?.user?._id || (String(auth?.user?.id || '').match(/^[a-f\d]{24}$/i) ? auth.user.id : '');

  async function loadTasks(status = '', projectId = '') {
    try {
      const params = new URLSearchParams();
      if (status) params.set('status', status);
      if (projectId) params.set('projectId', projectId);
      const query = params.toString();
      setTasks(await request('/tasks' + (query ? '?' + query : '')));
    } catch (error) { setMessage(error.message); }
  }

  function updateTask(field, value) {
    setTaskForm(prev => ({ ...prev, [field]: value }));
  }

  function resetTask() {
    setEditingTaskId(null);
    setTaskForm({ ...emptyTask });
  }

  async function saveTask(e) {
    e.preventDefault();
    try {
      const payload = {
        ...taskForm,
        assignedTo: taskForm.assignedTo || null,
        dueDate: taskForm.dueDate || null
      };
      if (editingTaskId) {
        await request(`/tasks/${editingTaskId}`, 'PATCH', payload);
        setMessage('Task updated successfully');
      } else {
        await request('/tasks', 'POST', payload);
        setMessage('Task added successfully');
      }
      resetTask();
      await loadTasks(taskStatusFilter, taskProjectFilter);
    } catch (error) { setMessage(error.message); }
  }

  function editTask(task) {
    setEditingTaskId(task._id);
    setTaskForm({
      title: task.title || '', description: task.description || '',
      projectId: task.projectId?._id || task.projectId || '',
      assignedTo: task.assignedTo?._id || task.assignedTo || '',
      priority: task.priority || 'medium', status: task.status || 'todo',
      dueDate: task.dueDate?.slice(0, 10) || ''
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function deleteTask(id) {
    if (!window.confirm('Delete this task?')) return;
    try {
      await request(`/tasks/${id}`, 'DELETE');
      if (editingTaskId === id) resetTask();
      await loadTasks(taskStatusFilter, taskProjectFilter);
      setMessage('Task deleted successfully');
    } catch (error) { setMessage(error.message); }
  }

  async function loadProjects(status = '') {
    try {
      const query = status ? `?status=${encodeURIComponent(status)}` : '';
      setProjects(await request('/projects' + query));
    } catch (error) { setMessage(error.message); }
  }

  function updateProject(field, value) {
    setProjectForm(prev => ({ ...prev, [field]: value }));
  }

  function resetProject() {
    setEditingProjectId(null);
    setProjectForm({ ...emptyProject });
  }

  async function saveProject(e) {
    e.preventDefault();
    try {
      const payload = {
        ...projectForm,
        budget: Number(projectForm.budget),
        progress: Number(projectForm.progress),
        startDate: projectForm.startDate || null,
        deadline: projectForm.deadline || null
      };
      if (editingProjectId) {
        await request(`/projects/${editingProjectId}`, 'PATCH', payload);
        setMessage('Project updated successfully');
      } else {
        await request('/projects', 'POST', payload);
        setMessage('Project added successfully');
      }
      resetProject();
      await loadProjects(projectStatusFilter);
    } catch (error) { setMessage(error.message); }
  }

  function editProject(project) {
    setEditingProjectId(project._id);
    setProjectForm({
      projectName: project.projectName || '',
      clientId: project.clientId?._id || project.clientId || '',
      description: project.description || '',
      projectType: project.projectType || 'website',
      budget: String(project.budget ?? 0),
      currency: project.currency || 'PKR',
      startDate: project.startDate?.slice(0, 10) || '',
      deadline: project.deadline?.slice(0, 10) || '',
      status: project.status || 'planning',
      progress: String(project.progress ?? 0)
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function deleteProject(id) {
    if (!window.confirm('Delete this project?')) return;
    try {
      await request(`/projects/${id}`, 'DELETE');
      if (editingProjectId === id) resetProject();
      await loadProjects(projectStatusFilter);
      setMessage('Project deleted successfully');
    } catch (error) { setMessage(error.message); }
  }


  async function request(path, method = 'GET', body, token) {
    const clerkToken = token || (isSignedIn ? await getToken() : null);
    const r = await fetch(API_URL + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(clerkToken ? { Authorization: `Bearer ${clerkToken}` } : {})
      },
      body: body === undefined ? undefined : JSON.stringify(body)
    });

    const data = await r.json().catch(() => ({}));

    if (!r.ok) {
      throw Error(data.message || 'Request failed');
    }

    return data;
  }

  async function loadClients() {
    try {
      setClients(await request('/clients'));
    } catch (error) {
      setMessage(error.message);
    }
  }

  async function addClient(e) {
    e.preventDefault();

    try {
      await request('/clients', 'POST', {
        name: clientName,
        company
      });

      setClientName('');
      setCompany('');
      await loadClients();
      setMessage('Client added successfully');
    } catch (error) {
      setMessage(error.message);
    }
  }

  async function loadLeads() {
    try {
      const params = new URLSearchParams();

      if (search.trim()) params.set('search', search.trim());
      if (statusFilter) params.set('status', statusFilter);

      const query = params.toString();
      const data = await request('/leads' + (query ? '?' + query : ''));

      setLeads(data);
    } catch (error) {
      setMessage(error.message);
    }
  }

  useEffect(() => {
    if (!auth) return;

    loadContacts();
    loadClients();
    loadLeads();
    loadProjects();
    loadTasks();
    loadEmployees();
    loadInvoices();
    loadDashboard();
    loadProfile();
    if (auth.user?.role === 'admin') { loadTeams(); loadUserAccounts(); }
  }, [auth]);

  async function saveLead(e) {
    e.preventDefault();

    try {
      if (editingId) {
        await request(`/leads/${editingId}`, 'PATCH', leadForm);
        setMessage('Lead updated successfully');
      } else {
        await request('/leads', 'POST', leadForm);
        setMessage('Lead added successfully');
      }

      resetLeadForm();
      await loadLeads();
    } catch (error) {
      setMessage(error.message);
    }
  }

  function resetLeadForm() {
    setEditingId(null);
    setLeadForm({
      firstName: '',
      lastName: '',
      companyName: '',
      email: '',
      phone: '',
      status: 'new',
      rating: 'warm',
      source: 'website',
      description: ''
    });
  }

  function editLead(lead) {
    setEditingId(lead._id);

    setLeadForm({
      firstName: lead.firstName || '',
      lastName: lead.lastName || '',
      companyName: lead.companyName || '',
      email: lead.email || '',
      phone: lead.phone || '',
      status: lead.status || 'new',
      rating: lead.rating || 'warm',
      source: lead.source || 'website',
      description: lead.description || ''
    });

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function deleteLead(id) {
    if (!window.confirm('Are you sure you want to delete this lead?')) {
      return;
    }

    try {
      await request(`/leads/${id}`, 'DELETE');
      await loadLeads();
      setMessage('Lead deleted successfully');
    } catch (error) {
      setMessage(error.message);
    }
  }

  const updateLead = (field, value) => {
    setLeadForm(prev => ({ ...prev, [field]: value }));
  };

  return (
    <div className="app">
      {auth && (
  <aside>
        <img
  src={techvisionLogo}
  alt="Technvision Logo"
  className="brand-logo"
/>
        <p>SOFTWARE HOUSE CRM</p>

        <nav>
          <div className={page === 'dashboard' ? 'tv-active' : ''} onClick={() => { setPage('dashboard'); if (auth) loadDashboard(); }}>
            ◫ Dashboard
          </div>
          <div className={page === 'clients' ? 'tv-active' : ''} onClick={() => setPage('clients')}>
            ♙ Clients
          </div>
          <div className={page === 'contacts' ? 'tv-active' : ''} onClick={() => { setPage('contacts'); loadContacts(contactSearch, contactStatusFilter); }}>
            ♧ Contacts
          </div>
          <div className={page === 'leads' ? 'tv-active' : ''} onClick={() => setPage('leads')}>
            ◇ Leads
          </div>
          <div className={page === 'projects' ? 'tv-active' : ''} onClick={() => { setPage('projects'); loadProjects(projectStatusFilter); }}>▣ Projects</div>
          <div className={page === 'tasks' ? 'tv-active' : ''} onClick={() => { setPage('tasks'); loadTasks(taskStatusFilter, taskProjectFilter); }}>☷ Tasks</div>
          <div className={page === 'employees' ? 'tv-active' : ''} onClick={() => { setPage('employees'); loadEmployees(); }}>♙ Employees</div>
          {auth.user?.role === 'admin' && <div className={page === 'teams' ? 'tv-active' : ''} onClick={() => { setPage('teams'); loadTeams(); loadUserAccounts(); }}>♧ Teams</div>}
          <div className={page === 'invoices' ? 'tv-active' : ''} onClick={() => { setPage('invoices'); loadInvoices(); }}>▤ Invoices</div>
          {auth && <div className={page === 'profile' ? 'tv-active' : ''} onClick={() => { setPage('profile'); setProfileMenuOpen(false); loadProfile(); }}>◉ My Profile</div>}
          {auth && (
  <div className="tv-sidebar-logout" onClick={logout}>
    ↪ Logout
  </div>
)}
        </nav>
      </aside>
    )}

      <main>
        <header>
          <h1>
            {!auth
              ? 'Welcome to Technvision CRM'
              : page === 'leads'
              ? 'Leads Management'
               : page === 'contacts'
               ? 'Contacts Management'
              : page === 'clients'
              ? 'Client Management'
              : page === 'projects'
              ? 'Projects Management'
              : page === 'tasks'
              ? 'Tasks Management'
              : page === 'employees'
              ? 'Employees Management'
              : page === 'teams'
               ? 'Teams Management'
               : page === 'invoices'
              ? 'Invoices & Payments'
              : page === 'profile'
              ? 'My Profile'
              : 'CRM Dashboard'}
          </h1>
          {auth ? (
            <div className="tv-profile-menu-wrap">
              <button type="button" className="tv-profile-trigger" onClick={() => setProfileMenuOpen(open => !open)} aria-expanded={profileMenuOpen}>
                <span className="tv-avatar">{profile?.avatarUrl ? <img src={profile.avatarUrl} alt="Profile" /> : (profile?.name || auth.user?.name || 'A').slice(0, 1).toUpperCase()}</span>
                <span className="tv-profile-identity"><strong>{profile?.name || auth.user?.name || 'Admin'}</strong><small>{profile?.role || auth.user?.role || 'admin'}</small></span>
                <span>⌄</span>
              </button>
              {profileMenuOpen && <div className="tv-profile-dropdown">
                <button type="button" onClick={() => { setPage('profile'); setProfileMenuOpen(false); loadProfile(); }}>◉ My Profile</button>
                <button type="button" onClick={() => { setPage('profile'); setProfileMenuOpen(false); loadProfile(); }}>⚙ Account Settings</button>
                <button type="button" className="tv-logout" onClick={logout}>↪ Logout</button>
              </div>}
            </div>
          ) : <span>Technvision CRM</span>}
        </header>

        {!isLoaded ? (
          <section className="panel login"><h2>Loading authentication...</h2></section>
        ) : authLoading ? (
          <section className="panel login"><h2>Loading CRM account...</h2></section>
        ) : authError && isSignedIn ? (
          <section className="panel login"><h2>CRM account connection failed</h2><p role="alert">{authError}</p><p>Check that the backend is running and your Clerk user ID is linked to a MongoDB CRM user.</p><button type="button" onClick={logout}>Sign out</button></section>
        ) : !auth ? (
         <section className="panel login tv-clerk-login">
  <h2>Sign in to Technvision CRM</h2>

  <SignIn
    routing="hash"
    appearance={{
      elements: {
        rootBox: {
          width: '100%',
          maxWidth: '100%'
        },
        cardBox: {
          width: '100%',
          maxWidth: '100%'
        },
        card: {
          width: '100%',
          maxWidth: '100%'
        },
        main: {
          width: '100%'
        },
        form: {
          width: '100%'
        },
        formFieldRow: {
          width: '100%'
        },
        formField: {
          width: '100%'
        },
        formFieldInput: {
          width: '100%'
        },
        formFieldInputGroup: {
          width: '100%'
        },
        formButtonPrimary: {
          width: '100%'
        },
        socialButtonsBlockButton: {
          width: '100%'
        }
      }
    }}
  />
</section>        ) : (
          <>
            {page === 'profile' && (
              <div className="tv-profile-page">
                <div className="tv-profile-banner">
                  <div className="tv-avatar tv-avatar-large">{profile?.avatarUrl ? <img src={profile.avatarUrl} alt="Profile" /> : (profile?.name || auth.user?.name || 'A').slice(0, 1).toUpperCase()}</div>
                  <div><h2>{profile?.name || auth.user?.name || 'Admin'}</h2><p>{profile?.email || auth.user?.email || ''}</p><span className="tv-role-badge">{profile?.role || auth.user?.role || 'admin'}</span></div>
                </div>
                {profileMessage && <p className="tv-profile-notice" role="status">{profileMessage}</p>}
                <div className="tv-profile-grid">
                  <section className="panel tv-profile-card">
                    <h2>Personal Information</h2><p>Manage your Technvision account details.</p>
                    <form onSubmit={saveProfile}>
                      <label>Full Name<input required maxLength="120" value={profileForm.name} onChange={e => setProfileForm(prev => ({ ...prev, name: e.target.value }))} /></label>
                      <label>Email Address<input required type="email" value={profileForm.email} onChange={e => setProfileForm(prev => ({ ...prev, email: e.target.value }))} /></label>
                      <label>Phone Number<input type="tel" maxLength="30" value={profileForm.phone} onChange={e => setProfileForm(prev => ({ ...prev, phone: e.target.value }))} placeholder="Enter phone number" /></label>
                      <label>Profile Photo URL<input type="url" value={profileForm.avatarUrl} onChange={e => setProfileForm(prev => ({ ...prev, avatarUrl: e.target.value }))} placeholder="https://example.com/photo.jpg" /></label>
                      <button type="submit" disabled={profileBusy}>{profileBusy ? 'Saving...' : 'Save Changes'}</button>
                    </form>
                  </section>
                                     <section className="panel tv-profile-card">
                     <h2>Account Security</h2>
                     <p>Password, sessions, and sign-in methods are managed securely by Clerk.</p>
                     <button type="button" onClick={() => openUserProfile()}>Manage Sign-in & Security</button>
                   </section>
                </div>
                <section className="panel tv-profile-card tv-account-info"><h2>Account Information</h2><p>Role: {profile?.role || auth.user?.role || 'admin'}</p><button type="button" className="danger" onClick={logout}>Logout</button></section>
              </div>
            )}

            {page === 'dashboard' && (
              <div className="tv-dashboard">
                <div className="tv-dashboard-top">
                  <div>
                    <h2>Business Overview</h2>
                    <p>Live organization statistics from MongoDB</p>
                  </div>
                  <button type="button" onClick={loadDashboard} disabled={dashboardLoading}>
                    {dashboardLoading ? 'Refreshing...' : '↻ Refresh Dashboard'}
                  </button>
                </div>
                {dashboardError && <p className="tv-dashboard-error">Dashboard API: {dashboardError}</p>}
                {!dashboard && dashboardLoading && <section className="panel">Loading dashboard data...</section>}
                {dashboard && (
                  <>
                    <div className="tv-stat-grid">
                      {[
                        ['Total Clients', dashboard.stats?.totalClients, '👥'],
                        ['Total Leads', dashboard.stats?.totalLeads, '◇'],
                        ['Total Projects', dashboard.stats?.totalProjects, '▣'],
                        ['Active Projects', dashboard.stats?.activeProjects, '⚡'],
                        ['Pending Tasks', dashboard.stats?.pendingTasks, '☷'],
                        ['Employees', dashboard.stats?.totalEmployees, '♙'],
                        ['Total Invoices', dashboard.stats?.totalInvoices, '▤'],
                        ['Total Tasks', dashboard.stats?.totalTasks, '✓']
                      ].map(([label, value, symbol]) => (
                        <article className="tv-stat" key={label}>
                          <div className="tv-stat-head"><span>{label}</span><span className="tv-stat-icon">{symbol}</span></div>
                          <strong>{Number(value ?? 0).toLocaleString()}</strong>
                        </article>
                      ))}
                    </div>
                    <div className="tv-dashboard-section-title"><h3>Financial Overview</h3><span>Grouped by currency</span></div>
                    {dashboard.financials?.length ? (
                      <div className="tv-finance-grid">
                        {dashboard.financials.map(fin => (
                          <section className="tv-finance" key={fin._id}>
                            <div className="tv-finance-heading">{fin._id} <span>Invoice summary</span></div>
                            <div><span>Total Invoiced</span><strong>{dashboardMoney(fin.totalInvoiced, fin._id)}</strong></div>
                            <div><span>Revenue Received</span><strong className="tv-positive">{dashboardMoney(fin.revenueReceived, fin._id)}</strong></div>
                            <div><span>Outstanding Balance</span><strong className="tv-warning">{dashboardMoney(fin.outstandingBalance, fin._id)}</strong></div>
                            <div className="tv-progress"><div style={{width:`${fin.totalInvoiced > 0 ? Math.min(100, Math.max(0, 100 * fin.revenueReceived / fin.totalInvoiced)) : 0}%`}} /></div>
                            <small>{fin.totalInvoiced > 0 ? (100 * fin.revenueReceived / fin.totalInvoiced).toFixed(1) : '0.0'}% collected</small>
                          </section>
                        ))}
                      </div>
                    ) : <section className="panel">No invoice data yet.</section>}
                    <div className="tv-dashboard-panels">
                      <section className="tv-dashboard-panel">
                        <h3>Project Status Chart</h3>
                        {dashboard.charts?.projectStatuses?.length ? (
                          dashboard.charts.projectStatuses.map(item => {
                            const maximum = Math.max(1, ...dashboard.charts.projectStatuses.map(x => x.count));
                            return <div className="tv-chart-row" key={item._id}>
                              <div><span>{readableStatus(item._id)}</span><strong>{item.count}</strong></div>
                              <div className="tv-chart-track"><div style={{width:`${100 * item.count / maximum}%`}} /></div>
                            </div>;
                          })
                        ) : <p>No projects yet.</p>}
                      </section>
                      <section className="tv-dashboard-panel">
                        <h3>Recent Projects</h3>
                        <div className="table-wrap"><table><thead><tr><th>Project</th><th>Status</th><th>Progress</th></tr></thead><tbody>
                          {dashboard.recentProjects?.map(p => <tr key={p._id}>
                            <td>{p.projectName}</td><td>{readableStatus(p.status)}</td><td>{p.progress ?? 0}%</td>
                          </tr>)}
                          {!dashboard.recentProjects?.length && <tr><td colSpan="3">No projects yet.</td></tr>}
                        </tbody></table></div>
                      </section>
                    </div>
                    <section className="tv-dashboard-panel">
                      <div className="tv-dashboard-section-title"><h3>Recent Invoices</h3><span>Latest 5 invoices</span></div>
                      <div className="table-wrap"><table><thead><tr><th>Invoice</th><th>Client</th><th>Total</th><th>Received</th><th>Balance</th><th>Status</th></tr></thead><tbody>
                        {dashboard.recentInvoices?.map(inv => <tr key={inv._id}>
                          <td>{inv.invoiceNumber}</td><td>{inv.clientId?.name || '—'}</td>
                          <td>{dashboardMoney(inv.total, inv.currency)}</td>
                          <td>{dashboardMoney(inv.amountPaid, inv.currency)}</td>
                          <td>{dashboardMoney(inv.balanceDue, inv.currency)}</td>
                          <td>{readableStatus(inv.status)}</td>
                        </tr>)}
                        {!dashboard.recentInvoices?.length && <tr><td colSpan="6">No invoices yet.</td></tr>}
                      </tbody></table></div>
                    </section>
                  </>
                )}
              </div>
            )}

            {page === 'clients' && (
              <section className="panel">
                <div className="heading">
                  <h2>Clients</h2>
                  <button onClick={loadClients}>
                    Refresh clients
                  </button>
                </div>

                <form className="inline" onSubmit={addClient}>
                  <input
                    placeholder="Client name"
                    value={clientName}
                    onChange={e => setClientName(e.target.value)}
                    required
                  />
                  <input
                    placeholder="Company"
                    value={company}
                    onChange={e => setCompany(e.target.value)}
                  />
                  <button>Add client</button>
                </form>

                <table>
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Company</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {clients.map(c => (
                      <tr key={c._id}>
                        <td>{c.name}</td>
                        <td>{c.company || '—'}</td>
                        <td>{c.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            )}

            {page === 'contacts' && (
              <>
                <section className="panel">
                  <div className="heading">
                    <h2>{editingContactId ? 'Edit Contact' : 'Add New Contact'}</h2>
                  </div>
                  {contactMessage && <p className="message" role="status">{contactMessage}</p>}
                  <form onSubmit={saveContact}>
                    <div className="lead-grid">
                      <label>First Name
                        <input required maxLength="120" placeholder="First name" value={contactForm.firstName} onChange={e => setContactForm(prev => ({ ...prev, firstName: e.target.value }))} />
                      </label>
                      <label>Last Name
                        <input maxLength="120" placeholder="Last name" value={contactForm.lastName} onChange={e => setContactForm(prev => ({ ...prev, lastName: e.target.value }))} />
                      </label>
                      <label>Email
                        <input type="email" placeholder="contact@example.com" value={contactForm.email} onChange={e => setContactForm(prev => ({ ...prev, email: e.target.value }))} />
                      </label>
                      <label>Phone
                        <input type="tel" placeholder="Phone number" value={contactForm.phone} onChange={e => setContactForm(prev => ({ ...prev, phone: e.target.value }))} />
                      </label>
                      <label>Company
                        <input placeholder="Company name" value={contactForm.company} onChange={e => setContactForm(prev => ({ ...prev, company: e.target.value }))} />
                      </label>
                      <label>Job Title
                        <input placeholder="e.g. Marketing Manager" value={contactForm.jobTitle} onChange={e => setContactForm(prev => ({ ...prev, jobTitle: e.target.value }))} />
                      </label>
                      <label>Status
                        <select value={contactForm.status} onChange={e => setContactForm(prev => ({ ...prev, status: e.target.value }))}>
                          <option value="active">Active</option>
                          <option value="inactive">Inactive</option>
                        </select>
                      </label>
                    </div>
                    <label>Notes
                      <textarea placeholder="Contact notes" value={contactForm.notes} onChange={e => setContactForm(prev => ({ ...prev, notes: e.target.value }))} />
                    </label>
                    <div className="lead-actions">
                      <button type="submit" disabled={contactBusy}>{contactBusy ? 'Saving...' : editingContactId ? 'Update Contact' : 'Add Contact'}</button>
                      {editingContactId && <button type="button" onClick={resetContact}>Cancel</button>}
                    </div>
                  </form>
                </section>
                <section className="panel">
                  <div className="heading">
                    <h2>All Contacts</h2>
                    <button type="button" disabled={contactLoading} onClick={() => loadContacts(contactSearch, contactStatusFilter)}>Refresh Contacts</button>
                  </div>
                  <form className="lead-filters" onSubmit={e => { e.preventDefault(); loadContacts(contactSearch, contactStatusFilter); }}>
                    <input placeholder="Search name, email, company, phone..." value={contactSearch} onChange={e => setContactSearch(e.target.value)} />
                    <select value={contactStatusFilter} onChange={e => setContactStatusFilter(e.target.value)}>
                      <option value="">All Statuses</option>
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                    </select>
                    <button type="submit" disabled={contactLoading}>{contactLoading ? 'Loading...' : 'Search / Filter'}</button>
                    <button type="button" onClick={() => { setContactSearch(''); setContactStatusFilter(''); loadContacts('', ''); }}>Clear</button>
                  </form>
                  <div className="table-wrap">
                    <table>
                      <thead><tr><th>Name</th><th>Company</th><th>Job Title</th><th>Email</th><th>Phone</th><th>Status</th><th>Notes</th><th>Actions</th></tr></thead>
                      <tbody>
                        {contacts.map(contact => (
                          <tr key={contact._id}>
                            <td>{[contact.firstName, contact.lastName].filter(Boolean).join(' ')}</td>
                            <td>{contact.company || '—'}</td>
                            <td>{contact.jobTitle || '—'}</td>
                            <td>{contact.email || '—'}</td>
                            <td>{contact.phone || '—'}</td>
                            <td>{contact.status || 'active'}</td>
                            <td title={contact.notes || ''}>{contact.notes ? (contact.notes.length > 60 ? contact.notes.slice(0, 60) + '…' : contact.notes) : '—'}</td>
                            <td><div className="table-actions">
                              <button type="button" onClick={() => editContact(contact)}>Edit</button>
                              <button type="button" className="danger" disabled={contactBusy} onClick={() => deleteContact(contact._id)}>Delete</button>
                            </div></td>
                          </tr>
                        ))}
                        {!contacts.length && <tr><td colSpan={8}>{contactLoading ? 'Loading contacts...' : 'No contacts found.'}</td></tr>}
                      </tbody>
                    </table>
                  </div>
                </section>
              </>
            )}

            {page === 'projects' && (
              <>
                <section className="panel">
                  <div className="heading"><h2>{editingProjectId ? 'Edit Project' : 'Add New Project'}</h2></div>
                  <form onSubmit={saveProject}>
                    <div className="lead-grid">
                      <input placeholder="Project Name" required value={projectForm.projectName}
                        onChange={e => updateProject('projectName', e.target.value)} />
                      <select required value={projectForm.clientId}
                        onChange={e => updateProject('clientId', e.target.value)}>
                        <option value="">Select Client</option>
                        {clients.map(c => <option key={c._id} value={c._id}>{c.name} — {c.company || 'No company'}</option>)}
                      </select>
                      <select value={projectForm.projectType} onChange={e => updateProject('projectType', e.target.value)}>
                        <option value="website">Website</option>
                        <option value="mobile_app">Mobile App</option>
                        <option value="software">Software</option>
                        <option value="ecommerce">Ecommerce</option>
                        <option value="other">Other</option>
                      </select>
                      <input type="number" min="0" step="0.01" placeholder="Budget" required
                        value={projectForm.budget} onChange={e => updateProject('budget', e.target.value)} />
                      <select value={projectForm.currency} onChange={e => updateProject('currency', e.target.value)}>
                        <option value="PKR">PKR</option><option value="USD">USD</option>
                        <option value="GBP">GBP</option><option value="EUR">EUR</option>
                      </select>
                      <label>Start Date <input type="date" value={projectForm.startDate}
                        onChange={e => updateProject('startDate', e.target.value)} /></label>
                      <label>Deadline <input type="date" min={projectForm.startDate || undefined}
                        value={projectForm.deadline} onChange={e => updateProject('deadline', e.target.value)} /></label>
                      <select value={projectForm.status} onChange={e => updateProject('status', e.target.value)}>
                        <option value="planning">Planning</option><option value="in_progress">In Progress</option>
                        <option value="on_hold">On Hold</option><option value="completed">Completed</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                      <label>Progress: {projectForm.progress}%
                        <input type="range" min="0" max="100" value={projectForm.progress}
                          onChange={e => updateProject('progress', e.target.value)} />
                      </label>
                    </div>
                    <textarea placeholder="Project Description" value={projectForm.description}
                      onChange={e => updateProject('description', e.target.value)} />
                    <div className="lead-actions">
                      <button type="submit">{editingProjectId ? 'Update Project' : 'Add Project'}</button>
                      {editingProjectId && <button type="button" onClick={resetProject}>Cancel</button>}
                    </div>
                  </form>
                </section>
                <section className="panel">
                  <div className="heading"><h2>All Projects</h2>
                    <button onClick={() => loadProjects(projectStatusFilter)}>Refresh Projects</button></div>
                  <div className="lead-filters">
                    <select value={projectStatusFilter} onChange={e => setProjectStatusFilter(e.target.value)}>
                      <option value="">All Statuses</option><option value="planning">Planning</option>
                      <option value="in_progress">In Progress</option><option value="on_hold">On Hold</option>
                      <option value="completed">Completed</option><option value="cancelled">Cancelled</option>
                    </select>
                    <button onClick={() => loadProjects(projectStatusFilter)}>Filter</button>
                  </div>
                  <div className="table-wrap"><table><thead><tr>
                    <th>Project</th><th>Client</th><th>Budget</th><th>Deadline</th>
                    <th>Status</th><th>Progress</th><th>Actions</th>
                  </tr></thead><tbody>
                    {projects.map(p => <tr key={p._id}>
                      <td>{p.projectName}</td><td>{p.clientId?.name || '—'}</td>
                      <td>{p.currency} {Number(p.budget || 0).toLocaleString()}</td>
                      <td>{p.deadline ? p.deadline.slice(0, 10) : '—'}</td>
                      <td>{p.status.replaceAll('_', ' ')}</td><td>{p.progress}%</td>
                      <td><div className="table-actions">
                        <button onClick={() => editProject(p)}>Edit</button>
                        <button className="danger" onClick={() => deleteProject(p._id)}>Delete</button>
                      </div></td>
                    </tr>)}
                    {!projects.length && <tr><td colSpan="7">No projects found.</td></tr>}
                  </tbody></table></div>
                </section>
              </>
            )}

            {page === 'tasks' && (
              <>
                <section className="panel">
                  <div className="heading"><h2>{editingTaskId ? 'Edit Task' : 'Add New Task'}</h2></div>
                  <form onSubmit={saveTask}>
                    <div className="lead-grid">
                      <input required placeholder="Task Title" value={taskForm.title}
                        onChange={e => updateTask('title', e.target.value)} />
                      <select required value={taskForm.projectId}
                        onChange={e => updateTask('projectId', e.target.value)}>
                        <option value="">Select Project</option>
                        {projects.map(p => <option key={p._id} value={p._id}>{p.projectName}</option>)}
                      </select>
                      <select value={taskForm.assignedTo}
                        onChange={e => updateTask('assignedTo', e.target.value)}>
                        <option value="">Unassigned</option>
                        {currentUserId && <option value={currentUserId}>{auth.user.name} (Me)</option>}
                        {taskForm.assignedTo && taskForm.assignedTo !== currentUserId &&
                          <option value={taskForm.assignedTo}>Previously assigned employee</option>}
                      </select>
                      <select value={taskForm.priority}
                        onChange={e => updateTask('priority', e.target.value)}>
                        <option value="low">Low</option><option value="medium">Medium</option>
                        <option value="high">High</option><option value="urgent">Urgent</option>
                      </select>
                      <select value={taskForm.status}
                        onChange={e => updateTask('status', e.target.value)}>
                        <option value="todo">To Do</option><option value="in_progress">In Progress</option>
                        <option value="review">Review</option><option value="completed">Completed</option>
                      </select>
                      <label>Due Date
                        <input type="date" value={taskForm.dueDate}
                          onChange={e => updateTask('dueDate', e.target.value)} />
                      </label>
                    </div>
                    <textarea placeholder="Task Description" value={taskForm.description}
                      onChange={e => updateTask('description', e.target.value)} />
                    <div className="lead-actions">
                      <button type="submit">{editingTaskId ? 'Update Task' : 'Add Task'}</button>
                      {editingTaskId && <button type="button" onClick={resetTask}>Cancel</button>}
                    </div>
                  </form>
                  <p>Employee assignment currently supports your logged-in account. A full team dropdown will be added with the Employees API.</p>
                </section>
                <section className="panel">
                  <div className="heading"><h2>All Tasks</h2>
                    <button onClick={() => loadTasks(taskStatusFilter, taskProjectFilter)}>Refresh Tasks</button>
                  </div>
                  <div className="lead-filters">
                    <select value={taskStatusFilter} onChange={e => setTaskStatusFilter(e.target.value)}>
                      <option value="">All Statuses</option><option value="todo">To Do</option>
                      <option value="in_progress">In Progress</option><option value="review">Review</option>
                      <option value="completed">Completed</option>
                    </select>
                    <select value={taskProjectFilter} onChange={e => setTaskProjectFilter(e.target.value)}>
                      <option value="">All Projects</option>
                      {projects.map(p => <option key={p._id} value={p._id}>{p.projectName}</option>)}
                    </select>
                    <button onClick={() => loadTasks(taskStatusFilter, taskProjectFilter)}>Filter</button>
                  </div>
                  <div className="table-wrap"><table><thead><tr>
                    <th>Task</th><th>Project</th><th>Assigned To</th><th>Priority</th>
                    <th>Status</th><th>Due Date</th><th>Actions</th>
                  </tr></thead><tbody>
                    {tasks.map(t => <tr key={t._id}>
                      <td>{t.title}</td>
                      <td>{t.projectId?.projectName || '—'}</td>
                      <td>{t.assignedTo?.name || 'Unassigned'}</td>
                      <td>{t.priority}</td><td>{t.status.replaceAll('_', ' ')}</td>
                      <td>{t.dueDate ? t.dueDate.slice(0, 10) : '—'}</td>
                      <td><div className="table-actions">
                        <button onClick={() => editTask(t)}>Edit</button>
                        <button className="danger" onClick={() => deleteTask(t._id)}>Delete</button>
                      </div></td>
                    </tr>)}
                    {!tasks.length && <tr><td colSpan="7">No tasks found.</td></tr>}
                  </tbody></table></div>
                </section>
              </>
            )}

            {page === 'employees' && (
              <>
                <section className="panel">
                  <div className="heading"><h2>{editingEmployeeId ? 'Edit Employee' : 'Add New Employee'}</h2></div>
                  <form onSubmit={saveEmployee}>
                    <div className="lead-grid">
                      <input placeholder="Employee Name" required value={employeeForm.name}
                        onChange={e => updateEmployee('name', e.target.value)} />
                      <input type="email" placeholder="Email" required value={employeeForm.email}
                        onChange={e => updateEmployee('email', e.target.value)} />
                      <input placeholder="Phone" value={employeeForm.phone}
                        onChange={e => updateEmployee('phone', e.target.value)} />
                      <select value={employeeForm.department} onChange={e => updateEmployee('department', e.target.value)}>
                        <option value="development">Development</option>
                        <option value="design">Design</option>
                        <option value="marketing">Marketing</option>
                        <option value="sales">Sales</option>
                        <option value="management">Management</option>
                        <option value="other">Other</option>
                      </select>
                      <input placeholder="Designation (e.g. React Developer)" value={employeeForm.designation}
                        onChange={e => updateEmployee('designation', e.target.value)} />
                      <label>Salary
                        <input type="number" min="0" step="0.01" required value={employeeForm.salary}
                          onChange={e => updateEmployee('salary', e.target.value)} />
                      </label>
                      <label>Joining Date
                        <input type="date" value={employeeForm.joiningDate}
                          onChange={e => updateEmployee('joiningDate', e.target.value)} />
                      </label>
                      <select value={employeeForm.status} onChange={e => updateEmployee('status', e.target.value)}>
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                      </select>
                    </div>
                    <div className="lead-actions">
                      <button type="submit">{editingEmployeeId ? 'Update Employee' : 'Add Employee'}</button>
                      {editingEmployeeId && <button type="button" onClick={resetEmployee}>Cancel</button>}
                    </div>
                  </form>
                </section>
                <section className="panel">
                  <div className="heading"><h2>All Employees</h2>
                    <button onClick={loadEmployees}>Refresh Employees</button>
                  </div>
                  <div className="table-wrap"><table><thead><tr>
                    <th>Name</th><th>Email</th><th>Department</th><th>Designation</th>
                    <th>Salary</th><th>Joining Date</th><th>Status</th><th>Actions</th>
                  </tr></thead><tbody>
                    {employees.map(emp => <tr key={emp._id}>
                      <td>{emp.name}</td><td>{emp.email}</td><td>{emp.department}</td>
                      <td>{emp.designation || '—'}</td>
                      <td>{Number(emp.salary || 0).toLocaleString()}</td>
                      <td>{emp.joiningDate ? emp.joiningDate.slice(0, 10) : '—'}</td>
                      <td>{emp.status}</td>
                      <td><div className="table-actions">
                        <button onClick={() => editEmployee(emp)}>Edit</button>
                        <button className="danger" onClick={() => deleteEmployee(emp._id)}>Delete</button>
                      </div></td>
                    </tr>)}
                    {!employees.length && <tr><td colSpan="8">No employees found.</td></tr>}
                  </tbody></table></div>
                </section>
              </>
            )}


{page === 'employees' && auth.user?.role === 'admin' && (
  <section className="panel">
    <div className="heading">
      <h2>Employee Login Accounts</h2>
      <button type="button" onClick={loadUserAccounts}>
        Refresh Accounts
      </button>
    </div>

    <p>
      Send a Clerk invitation to an existing employee or manager.
    </p>

    {accountMessage && (
      <p className="message" role="status">
        {accountMessage}
      </p>
    )}

    <form onSubmit={createUserAccount}>
      <div className="lead-grid">
        <label>
          Select Employee
          <select
            required
            value={accountForm.employeeId}
            onChange={e => {
              const employee = employees.find(emp => emp._id === e.target.value);
              const existing = userAccounts.find(user =>
                user.email?.trim().toLowerCase() === employee?.email?.trim().toLowerCase()
              );
              setAccountForm(prev => ({
                ...prev,
                employeeId: e.target.value,
                role: existing?.role === 'manager' ? 'manager' : 'employee'
              }));
            }}
          >
            <option value="">Select Employee</option>

            {employees
              .filter(emp =>
                emp.status === 'active' &&
                Boolean(emp.email?.trim()) &&
                !userAccounts.some(user =>
                  user.email?.trim().toLowerCase() === emp.email.trim().toLowerCase() &&
                  Boolean(user.clerkUserId)
                )
              )
              .map(emp => (
                <option key={emp._id} value={emp._id}>
                  {emp.name} — {emp.email}
                </option>
              ))}
          </select>
        </label>

        <label>
          Account Role
          <select
            value={accountForm.role}
            disabled={userAccounts.some(user =>
              user.email?.trim().toLowerCase() === employees.find(emp => emp._id === accountForm.employeeId)?.email?.trim().toLowerCase()
            )}
            onChange={e =>
              setAccountForm(prev => ({
                ...prev,
                role: e.target.value
              }))
            }
          >
            <option value="employee">Employee</option>
            <option value="manager">Manager</option>
          </select>
        </label>


      </div>
      {userAccounts.some(user =>
        user.email?.trim().toLowerCase() === employees.find(emp => emp._id === accountForm.employeeId)?.email?.trim().toLowerCase()
      ) && <p>Existing CRM account: its assigned role is preserved for this invitation.</p>}

      <div className="lead-actions">
        <button type="submit" disabled={accountBusy}>
          {accountBusy
            ? 'Sending Invitation...'
            : 'Send Clerk Invitation'}
        </button>
      </div>
    </form>

    <div className="heading" style={{ marginTop: 28 }}>
      <h2>Existing Login Accounts</h2>
    </div>

    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Email</th>
            <th>Role</th>
          </tr>
        </thead>

        <tbody>
          {userAccounts.map(user => (
            <tr key={user._id}>
              <td>{user.name}</td>
              <td>{user.email}</td>
              <td>
                <span className="tv-role-badge">
                  {user.role}
                </span>
              </td>
            </tr>
          ))}

          {!userAccounts.length && (
            <tr>
              <td colSpan="3">
                No accounts loaded. Click Refresh Accounts.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  </section>
)}



                         {page === 'teams' && auth.user?.role === 'admin' && (
               <>
                 <section className="panel">
                   <div className="heading"><h2>{editingTeamId ? 'Edit Team' : 'Create Team'}</h2><button type="button" onClick={loadTeams}>Refresh Teams</button></div>
                   {teamMessage && <p className="message" role="status">{teamMessage}</p>}
                   <form onSubmit={saveTeam}>
                     <div className="lead-grid">
                       <label>Team Name
                         <input required maxLength="100" placeholder="e.g. Development Team" value={teamForm.name} onChange={e => setTeamForm(prev => ({...prev, name:e.target.value}))}/>
                       </label>
                       <label>Team Leader
                         <select value={teamForm.leaderId} onChange={e => setTeamForm(prev => ({...prev, leaderId:e.target.value}))}>
                           <option value="">No Team Leader</option>
                           {userAccounts.map(u => (
  <option key={u._id} value={u._id}>
    {u.name} ({u.role})
  </option>
))}
                         </select>
                       </label>
                     </div>
                     <label>Team Description
                       <textarea placeholder="What does this team do?" value={teamForm.description} onChange={e => setTeamForm(prev => ({...prev, description:e.target.value}))}/>
                     </label>
                     <h3>Assign Team Members</h3>
                     <div className="tv-team-members">
                       {userAccounts.map(u => (
                         <label key={u._id} className="tv-team-member">
                           <input type="checkbox" checked={teamForm.members.includes(u._id)} onChange={e => setTeamForm(prev => ({...prev, members:e.target.checked ? [...prev.members, u._id] : prev.members.filter(id => id !== u._id)}))}/>
                           <span>{u.name} <small>({u.role})</small></span>
                         </label>
                       ))}
                       {userAccounts.length === 0 && <p>No user accounts available. Create an account from Employees first.</p>}
                     </div>
                     <div className="lead-actions" style={{marginTop:20}}>
                       <button type="submit" disabled={teamBusy}>{teamBusy ? 'Saving...' : editingTeamId ? 'Update Team' : 'Create Team'}</button>
                       {editingTeamId && <button type="button" onClick={resetTeam}>Cancel</button>}
                     </div>
                   </form>
                 </section>
                 <section className="panel">
                   <h2>All Teams</h2>
                   <div className="table-wrap"><table><thead><tr><th>Team</th><th>Description</th><th>Leader</th><th>Members</th><th>Actions</th></tr></thead><tbody>
                     {teams.map(team => {
                       const leaderId = team.teamLeadId?._id || team.teamLeadId;
                       const leader = userAccounts.find(u => u._id === leaderId);
                       return <tr key={team._id}>
                         <td>{team.name}</td><td>{team.description || '—'}</td>
                         <td>{team.teamLeadId?.name || leader?.name || '—'}</td>
                         <td>{(team.memberIds || []).length}</td>
                         <td><div className="table-actions"><button type="button" onClick={() => editTeam(team)}>Edit</button><button type="button" className="danger" onClick={() => deleteTeam(team._id)}>Delete</button></div></td>
                       </tr>;
                     })}
                     {!teams.length && <tr><td colSpan="5">No teams created yet.</td></tr>}
                   </tbody></table></div>
                 </section>
               </>
             )}

{page === 'invoices' && (
              <>
                <section className="panel">
                  <div className="heading"><h2>{editingInvoiceId ? 'Edit Invoice' : 'Create Professional Invoice'}</h2></div>
                  <form onSubmit={saveInvoice}>
                    <div className="lead-grid">
                      <label>Client
                        <select required value={invoiceForm.clientId} onChange={e=>setInvoiceForm(prev=>({...prev,clientId:e.target.value,projectId:''}))}>
                          <option value="">Select Client</option>
                          {clients.map(c=><option key={c._id} value={c._id}>{c.name} — {c.company||'No company'}</option>)}
                        </select>
                      </label>
                      <label>Project (optional)
                        <select value={invoiceForm.projectId} onChange={e=>updateInvoice('projectId',e.target.value)}>
                          <option value="">No Project</option>
                          {projects.filter(p=>(p.clientId?._id||p.clientId)===invoiceForm.clientId).map(p=><option key={p._id} value={p._id}>{p.projectName}</option>)}
                        </select>
                      </label>
                      <label>Issue Date <input type="date" required value={invoiceForm.issueDate} onChange={e=>updateInvoice('issueDate',e.target.value)}/></label>
                      <label>Due Date <input type="date" required min={invoiceForm.issueDate||undefined} value={invoiceForm.dueDate} onChange={e=>updateInvoice('dueDate',e.target.value)}/></label>
                      <label>Currency
                        <select value={invoiceForm.currency} onChange={e=>updateInvoice('currency',e.target.value)}>
                          {['PKR','USD','GBP','EUR','AED','SAR','CAD','AUD'].map(c=><option key={c} value={c}>{c}</option>)}
                        </select>
                      </label>
                    </div>
                    <h3>Invoice Services / Items</h3>
                    {invoiceForm.items.map((item,index)=>(
                      <div className="lead-grid" key={index} style={{marginBottom:12}}>
                        <input placeholder="Service description" required value={item.description} onChange={e=>updateInvoiceItem(index,'description',e.target.value)}/>
                        <label>Quantity <input type="number" min="0.01" step="0.01" required value={item.quantity} onChange={e=>updateInvoiceItem(index,'quantity',e.target.value)}/></label>
                        <label>Rate <input type="number" min="0" step="0.01" required value={item.rate} onChange={e=>updateInvoiceItem(index,'rate',e.target.value)}/></label>
                        <label>Amount <strong>{money((Number(item.quantity)||0)*(Number(item.rate)||0),invoiceForm.currency)}</strong></label>
                        <button type="button" className="danger" disabled={invoiceForm.items.length===1} onClick={()=>updateInvoice('items',invoiceForm.items.filter((_,i)=>i!==index))}>Remove</button>
                      </div>
                    ))}
                    <button type="button" onClick={()=>updateInvoice('items',[...invoiceForm.items,{description:'',quantity:'1',rate:'0'}])}>+ Add Service</button>
                    <div className="lead-grid" style={{marginTop:16}}>
                      <label>Discount (fixed amount) <input type="number" min="0" max={invoiceSubtotal} step="0.01" value={invoiceForm.discount} onChange={e=>updateInvoice('discount',e.target.value)}/></label>
                      <label>Tax Rate (%) <input type="number" min="0" max="100" step="0.01" value={invoiceForm.taxRate} onChange={e=>updateInvoice('taxRate',e.target.value)}/></label>
                    </div>
                    <div style={{margin:'14px 0'}}>
                      <p>Subtotal: <strong>{money(invoiceSubtotal,invoiceForm.currency)}</strong></p>
                      <p>Discount: {money(invoiceDiscount,invoiceForm.currency)}</p>
                      <p>Tax: {money(invoiceTax,invoiceForm.currency)}</p>
                      <h3>Grand Total: {money(invoiceTotal,invoiceForm.currency)}</h3>
                    </div>
                    <textarea placeholder="Invoice notes" value={invoiceForm.notes} onChange={e=>updateInvoice('notes',e.target.value)}/>
                    <div className="lead-actions"><button type="submit">{editingInvoiceId?'Update Invoice':'Create Invoice'}</button>{editingInvoiceId&&<button type="button" onClick={resetInvoice}>Cancel</button>}</div>
                  </form>
                </section>
                <section className="panel">
                  <div className="heading"><h2>All Invoices</h2><button onClick={loadInvoices}>Refresh Invoices</button></div>
                  <div className="table-wrap"><table><thead><tr><th>Invoice #</th><th>Client</th><th>Total</th><th>Paid</th><th>Balance</th><th>Due Date</th><th>Status</th><th>Actions</th></tr></thead><tbody>
                    {invoices.map(inv=><tr key={inv._id}>
                      <td>{inv.invoiceNumber}</td><td>{inv.clientId?.name||'—'}</td><td>{money(inv.total,inv.currency)}</td><td>{money(inv.amountPaid,inv.currency)}</td><td>{money(inv.balanceDue,inv.currency)}</td><td>{inv.dueDate?.slice(0,10)||'—'}</td><td>{inv.status.replaceAll('_',' ')}</td>
                      <td><div className="table-actions"><button onClick={()=>editInvoice(inv)}>Edit</button><button onClick={()=>{setPaymentInvoice(inv);setPaymentForm(prev=>({...prev,amount:String(inv.balanceDue)}));}} disabled={Number(inv.balanceDue)<=0}>Payment</button><button className="danger" onClick={()=>deleteInvoice(inv._id)}>Delete</button></div></td>
                    </tr>)}
                    {!invoices.length&&<tr><td colSpan="8">No invoices found.</td></tr>}
                  </tbody></table></div>
                </section>
                {paymentInvoice&&<section className="panel">
                  <h2>Record Payment — {paymentInvoice.invoiceNumber}</h2>
                  <p>Remaining Balance: <strong>{money(paymentInvoice.balanceDue,paymentInvoice.currency)}</strong></p>
                  <form onSubmit={recordPayment}>
                    <div className="lead-grid">
                      <label>Amount <input type="number" min="0.01" max={paymentInvoice.balanceDue} step="0.01" required value={paymentForm.amount} onChange={e=>setPaymentForm(prev=>({...prev,amount:e.target.value}))}/></label>
                      <label>Payment Date <input type="date" required value={paymentForm.paymentDate} onChange={e=>setPaymentForm(prev=>({...prev,paymentDate:e.target.value}))}/></label>
                      <label>Method <select value={paymentForm.method} onChange={e=>setPaymentForm(prev=>({...prev,method:e.target.value}))}>{['bank_transfer','cash','card','paypal','other'].map(m=><option key={m} value={m}>{m.replaceAll('_',' ')}</option>)}</select></label>
                      <input placeholder="Reference (optional)" value={paymentForm.reference} onChange={e=>setPaymentForm(prev=>({...prev,reference:e.target.value}))}/>
                    </div>
                    <textarea placeholder="Payment notes" value={paymentForm.notes} onChange={e=>setPaymentForm(prev=>({...prev,notes:e.target.value}))}/>
                    <div className="lead-actions"><button type="submit">Save Payment</button><button type="button" onClick={()=>setPaymentInvoice(null)}>Cancel</button></div>
                  </form>
                  <h3>Payment History</h3>
                  <div className="table-wrap"><table><thead><tr><th>Date</th><th>Amount</th><th>Method</th><th>Reference</th></tr></thead><tbody>
                    {paymentInvoice.payments?.map((p,i)=><tr key={p._id||i}><td>{p.paymentDate?.slice(0,10)}</td><td>{money(p.amount,paymentInvoice.currency)}</td><td>{p.method}</td><td>{p.reference||'—'}</td></tr>)}
                    {!paymentInvoice.payments?.length&&<tr><td colSpan="4">No payments yet.</td></tr>}
                  </tbody></table></div>
                </section>}
              </>
            )}

            {page === 'leads' && (
              <>
                <section className="panel">
                  <div className="heading">
                    <h2>
                      {editingId ? 'Edit Lead' : 'Add New Lead'}
                    </h2>
                  </div>

                  <form onSubmit={saveLead}>
                    <div className="lead-grid">
                      <input
                        placeholder="First Name"
                        value={leadForm.firstName}
                        onChange={e => updateLead('firstName', e.target.value)}
                        required
                      />

                      <input
                        placeholder="Last Name"
                        value={leadForm.lastName}
                        onChange={e => updateLead('lastName', e.target.value)}
                      />

                      <input
                        placeholder="Company Name"
                        value={leadForm.companyName}
                        onChange={e => updateLead('companyName', e.target.value)}
                      />

                      <input
                        type="email"
                        placeholder="Email"
                        value={leadForm.email}
                        onChange={e => updateLead('email', e.target.value)}
                      />

                      <input
                        placeholder="Phone"
                        value={leadForm.phone}
                        onChange={e => updateLead('phone', e.target.value)}
                      />

                      <select
                        value={leadForm.status}
                        onChange={e => updateLead('status', e.target.value)}
                      >
                        <option value="new">New</option>
                        <option value="contacted">Contacted</option>
                        <option value="qualified">Qualified</option>
                        <option value="won">Won</option>
                        <option value="lost">Lost</option>
                      </select>

                      <select
                        value={leadForm.rating}
                        onChange={e => updateLead('rating', e.target.value)}
                      >
                        <option value="hot">Hot</option>
                        <option value="warm">Warm</option>
                        <option value="cold">Cold</option>
                      </select>

                      <select
                        value={leadForm.source}
                        onChange={e => updateLead('source', e.target.value)}
                      >
                        <option value="website">Website</option>
                        <option value="referral">Referral</option>
                        <option value="social">Social Media</option>
                        <option value="email">Email</option>
                      </select>
                    </div>

                    <textarea
                      placeholder="Lead Description"
                      value={leadForm.description}
                      onChange={e => updateLead('description', e.target.value)}
                    />

                    <div className="lead-actions">
                      <button type="submit">
                        {editingId ? 'Update Lead' : 'Add Lead'}
                      </button>

                      {editingId && (
                        <button
                          type="button"
                          onClick={resetLeadForm}
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </form>
                </section>

                <section className="panel">
                  <div className="heading">
                    <h2>All Leads</h2>
                    <button onClick={loadLeads}>Refresh Leads</button>
                  </div>

                  <div className="lead-filters">
                    <input
                      placeholder="Search leads..."
                      value={search}
                      onChange={e => setSearch(e.target.value)}
                    />

                    <select
                      value={statusFilter}
                      onChange={e => setStatusFilter(e.target.value)}
                    >
                      <option value="">All Status</option>
                      <option value="new">New</option>
                      <option value="contacted">Contacted</option>
                      <option value="qualified">Qualified</option>
                      <option value="won">Won</option>
                      <option value="lost">Lost</option>
                    </select>

                    <button onClick={loadLeads}>Search</button>
                  </div>

                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Name</th>
                          <th>Company</th>
                          <th>Email</th>
                          <th>Status</th>
                          <th>Rating</th>
                          <th>Actions</th>
                        </tr>
                      </thead>

                      <tbody>
                        {leads.map(lead => (
                          <tr key={lead._id}>
                            <td>
                              {lead.firstName} {lead.lastName}
                            </td>
                            <td>{lead.companyName || '—'}</td>
                            <td>{lead.email || '—'}</td>
                            <td>{lead.status}</td>
                            <td>{lead.rating}</td>
                            <td>
                              <div className="table-actions">
                                <button onClick={() => editLead(lead)}>
                                  Edit
                                </button>
                                <button
                                  className="danger"
                                  onClick={() => deleteLead(lead._id)}
                                >
                                  Delete
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </>
            )}
          </>
        )}

        {message && <p className="message">{message}</p>}
      </main>
    </div>
  );
}

const clerkPublishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;

createRoot(document.getElementById('root')).render(
  clerkPublishableKey ? (
    <ClerkProvider publishableKey={clerkPublishableKey}>
      <App />
    </ClerkProvider>
  ) : (
    <div style={{ padding: 32, color: 'crimson' }}>
      Missing VITE_CLERK_PUBLISHABLE_KEY in frontend/.env
    </div>
  )
);
