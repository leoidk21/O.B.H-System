console.log("BudgetPage.js is loaded!");

class BudgetController {
    constructor() {
        this.events = [];
        this.currentClientFilter = 'all';
        this.init();
    }

    async init() {
        if (!checkAuth()) return;
        await this.loadExpensesData();
        this.setupEventListeners();
    }

    async loadExpensesData() {
        try {
            const data = await fetchApprovedEvents('budget');
            this.events = data.events;
            console.log("Loaded events with expenses:", this.events);
            
            this.populateClientFilter();
            this.displayBudgetOverview();
            this.displayEventsWithExpenses();
            // this.displayExpensesBreakdown();
            this.displayCoordinatorsFee();
            
            this.showContent();
        } catch (error) {
            console.error("Failed to load expenses data:", error);
            showNotification("Failed to load expenses information", "error");
        }
    }

    populateClientFilter() {
        const clientDropdown = document.querySelector('.client-dropdown');
        if (!clientDropdown) return;

        const uniqueClients = [...new Set(this.events.map(event => event.client_name))];
        
        clientDropdown.innerHTML = `
            <select class="client-filter-select" onchange="budgetController.filterByClient(this.value)">
                <option value="all">All Clients</option>
                ${uniqueClients.map(client => 
                    `<option value="${client}">${client}</option>`
                ).join('')}
            </select>
        `;
    }

    filterByClient(clientName) {
        this.currentClientFilter = clientName;
        this.displayBudgetOverview();
        this.displayEventsWithExpenses();
        this.displayCoordinatorsFee();
    }

    // FILTERED BY CLIENT'S NAME
    getFilteredEvents() {
        if (this.currentClientFilter === 'all') {
            return this.events;
        }
        return this.events.filter(event => 
            event.client_name === this.currentClientFilter
        );
    }

    displayEventsWithExpenses() {
        const expensesTbody = document.getElementById('expenses-tbody');
        if (!expensesTbody) return;

        const filteredEvents = this.getFilteredEvents();
        
        if (filteredEvents.length === 0) {
            expensesTbody.innerHTML = '<tr><td colspan="3" class="no-data">No events found</td></tr>';
            return;
        }

        expensesTbody.innerHTML = filteredEvents.map(event => {
            const expenses = event.expenses || [];
            const hasExpenses = expenses.length > 0;
            
            return `
                <tr>
                    <td>
                        <div class="event-info">
                            <strong>${event.client_name}</strong>
                        </div>
                    </td>
                    <td>
                        <span class="expense-count">
                            ${hasExpenses ? `${expenses.length} expense categories` : 'No expenses'}
                        </span>
                    </td>
                    <td>
                        ${hasExpenses ? 
                            `<button class="view-categories-btn" data-event-id="${event.id}">
                                View Expense Categories
                            </button>` : 
                            '<span class="no-expenses">No expenses recorded</span>'
                        }
                    </td>
                </tr>
            `;
        }).join('');
    }

    // DISPLAY ALL CLIENT'S BUDGET
    displayBudgetOverview() {
        const filteredEvents = this.getFilteredEvents();
        const budgetHeader = document.querySelector('.budget-header h1');

        if (filteredEvents.length === 0) {
            if (budgetHeader) {
                budgetHeader.textContent = "No Expenses Found";
            }
            return;
        }

        const totalBudget = filteredEvents.reduce((total, event) => {
            return total + (parseFloat(event.budget) || 0);
        }, 0);

        if (this.currentClientFilter !== 'all' && budgetHeader) {
            budgetHeader.textContent = `${this.currentClientFilter} - Budget`;
        } else if (filteredEvents.length > 0 && budgetHeader) {
            const uniqueClients = [...new Set(filteredEvents.map(e => e.client_name))];
            if (uniqueClients.length === 1) {
                budgetHeader.textContent = `${uniqueClients[0]} - Budget`;
            } else {
                budgetHeader.textContent = `Multiple Clients - Budget Overview`;
            }
        }
    }

    calculateTotalExpenses(event) {
        if (!event.expenses || !Array.isArray(event.expenses)) return 0;
        
        return event.expenses.reduce((total, expense) => {
            return total + (parseFloat(expense.amount) || 0);
        }, 0);
    }

    displayCoordinatorsFee() {
        const coordinatorsTbody = document.getElementById('coordinators-tbody');
        if (!coordinatorsTbody) return;

        const filteredEvents = this.getFilteredEvents();
        
        if (filteredEvents.length === 0) {
            coordinatorsTbody.innerHTML = '<tr><td colspan="5" class="no-data">No coordinator fees to display</td></tr>';
            return;
        }

        // Calculate coordinator fee for each event (20% of total expenses)
        coordinatorsTbody.innerHTML = filteredEvents.map(event => {
            let totalExpenses = 0;
            if (event.expenses && event.expenses.length > 0) {
                totalExpenses = event.expenses.reduce((sum, expense) => sum + parseFloat(expense.amount || 0), 0);
            }
            
            const coordinatorFee = totalExpenses * 0.20;
            const formattedFee = this.formatCurrency(coordinatorFee);
            
            return `
                <tr>
                    <td>
                        <div class="event-info">
                            <strong>${event.event_type}</strong>
                        </div>
                    </td>
                    <td>${event.package}</td>
                    <td>${this.formatDate(event.event_date)}</td>
                    <td><span class="status status-pending">Pending</span></td>
                    <td><span class="status send-reminder">Send Reminder</span></td>
                </tr>
            `;
        }).join('');
    }

    setupEventListeners() {
        // Handle category viewing
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('view-categories-btn')) {
                const eventId = e.target.dataset.eventId;
                this.showCategoriesModal(eventId);
            }
        });

        // Handle receipt viewing (existing)
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('view-receipt')) {
                const expenseId = e.target.dataset.expenseId;
                this.viewReceipt(expenseId);
            }
        });
    }

    showCategoriesModal(eventId) {
        const event = this.events.find(e => e.id == eventId);
        if (!event) return;

        const modal = document.getElementById("categories-modal");
        const categoriesBody = document.getElementById("categories-modal-body");
        
        if (!modal || !categoriesBody) return;

        // Populate categories
        if (!event.expenses || event.expenses.length === 0) {
            categoriesBody.innerHTML = '<p class="no-categories">No expenses recorded for this event</p>';
        } else {
            categoriesBody.innerHTML = event.expenses.map(expense => {
                const amount = this.formatCurrency(expense.amount);
                const statusClass = `status-${expense.status?.toLowerCase() || 'pending'}`;
                const statusText = expense.status ? 
                    expense.status.charAt(0).toUpperCase() + expense.status.slice(1) : 
                    'Pending';
                
                return `
                    <div class="category-item">
                        <div class="category-info">
                            <strong>${expense.category || 'Uncategorized'}</strong>
                            <span class="category-amount">${amount}</span>
                        </div>
                        <div class="category-details">
                            <span class="status ${statusClass}">${statusText}</span>
                            ${expense.proofUri ? 
                                `<button class="view-receipt-small" data-expense-id="${expense.id}">
                                    View Receipt
                                </button>` : 
                                '<span class="no-receipt">No Receipt</span>'
                            }
                        </div>
                    </div>
                `;
            }).join('');
        }

        // Update modal title
        const modalTitle = document.querySelector("#categories-modal .modal-title");
        if (modalTitle) {
            modalTitle.textContent = `${event.client_name} - Expense Categories`;
        }

        modal.style.display = "flex";
    }

    viewReceipt(expenseId) {
        let foundExpense = null;
        for (const event of this.events) {
            if (event.expenses) {
                foundExpense = event.expenses.find(e => e.id == expenseId);
                if (foundExpense) break;
            }
        }
        
        if (foundExpense && foundExpense.proof_of_payment) {
            const modal = document.getElementById("payment-modal");
            if (modal) {
                console.log(`Viewing receipt for expense ${expenseId}: ${foundExpense.proof_of_payment}`);
                modal.style.display = "flex";
            }
        } else {
            showNotification("No receipt available for this expense", "warning");
        }
    }

    showContent() {
        const budgetContent = document.querySelector('.budget-content');
        if (budgetContent) {
            budgetContent.classList.add('ready');
        }
    }

    // Utility functions
    formatCurrency(amount) {
        if (amount === null || amount === undefined || amount === '') {
            return '₱0.00';
        }
        
        const numAmount = typeof amount === 'string' ? 
            parseFloat(amount.replace(/[^\d.-]/g, '')) : 
            Number(amount);
        
        if (isNaN(numAmount)) {
            return '₱0.00';
        }
        
        return `₱${numAmount.toLocaleString('en-PH', { 
            minimumFractionDigits: 2, 
            maximumFractionDigits: 2 
        })}`;
    }

    formatDate(dateString) {
        if (!dateString) return 'Date not set';
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        });
    }
}

// Initialize the budget controller
const budgetController = new BudgetController();

// ====== MODAL HANDLERS ====== //
document.addEventListener("click", (e) => {
    // View Receipt Modal
    if (e.target.classList.contains("view-receipt")) {
        const modal = document.getElementById("payment-modal");
        if (modal) {
            modal.style.display = "flex";
            console.log("Receipt modal opened");
        }
    }

    if (e.target.classList.contains("close-modal")) {
        const modal = document.getElementById("payment-modal");
        if (modal) {
            modal.style.display = "none";
            console.log("Modal closed");
        }
    }

    // Send Reminder Modal
    if (e.target.classList.contains("send-reminder")) {
        const modal = document.getElementById("send-reminder-modal");
        if (modal) {
            modal.style.display = "flex";
            console.log("Reminder modal opened");
        }
    }

    if (e.target.classList.contains("close-send-reminder")) {
        const modal = document.getElementById("send-reminder-modal");
        if (modal) {
            modal.style.display = "none";
            console.log("Reminder modal closed");
        }
    }
});