console.log("BudgetPage.js is loaded!");

class BudgetController {
    constructor() {
        this.expenses = [];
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
            const data = await fetchApprovedEvents('expenses');
            this.expenses = data.expenses;
            console.log("💰 Loaded expenses:", this.expenses);
            
            this.populateClientFilter();
            this.displayBudgetOverview();
            this.displayExpensesBreakdown();
            this.displayCoordinatorsFee();
            
            // Show content when ready
            this.showContent();
        } catch (error) {
            console.error("Failed to load expenses data:", error);
            showNotification("Failed to load expenses information", "error");
        }
    }

    populateClientFilter() {
        const clientDropdown = document.querySelector('.client-dropdown');
        if (!clientDropdown) return;

        const uniqueClients = [...new Set(this.expenses.map(expense => expense.client_name))];
        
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
        this.displayExpensesBreakdown();
        this.displayCoordinatorsFee();
    }

    getFilteredExpenses() {
        if (this.currentClientFilter === 'all') {
            return this.expenses;
        }
        return this.expenses.filter(expense => 
            expense.client_name === this.currentClientFilter
        );
    }

    displayBudgetOverview() {
        const filteredExpenses = this.getFilteredExpenses();
        const budgetHeader = document.querySelector('.budget-header h1');
        
        if (filteredExpenses.length === 0) {
            if (budgetHeader) {
                budgetHeader.textContent = "No Expenses Found";
            }
            return;
        }

        // Update header based on filter
        if (this.currentClientFilter !== 'all' && budgetHeader) {
            budgetHeader.textContent = `${this.currentClientFilter} - Expenses`;
        } else if (filteredExpenses.length > 0 && budgetHeader) {
            const uniqueClients = [...new Set(filteredExpenses.map(e => e.client_name))];
            if (uniqueClients.length === 1) {
                budgetHeader.textContent = `${uniqueClients[0]} - Expenses`;
            } else {
                budgetHeader.textContent = "Multiple Clients - Expenses Overview";
            }
        }
    }

    displayExpensesBreakdown() {
        const expensesTbody = document.querySelector('.budget-container:first-child tbody');
        if (!expensesTbody) return;

        const filteredExpenses = this.getFilteredExpenses();
        
        if (filteredExpenses.length === 0) {
            expensesTbody.innerHTML = '<tr><td colspan="4" class="no-data">No expenses found for selected client</td></tr>';
            return;
        }

        expensesTbody.innerHTML = filteredExpenses.map(expense => {
            const amount = this.formatCurrency(expense.amount);
            const statusClass = `status-${expense.status?.toLowerCase() || 'pending'}`;
            const statusText = expense.status ? 
                expense.status.charAt(0).toUpperCase() + expense.status.slice(1) : 
                'Pending';
            
            return `
                <tr>
                    <td>
                        <div class="expense-info">
                            <strong>${expense.category || 'Uncategorized'}</strong>
                            <small>${expense.client_name} - ${expense.event_type}</small>
                            <small>${this.formatDate(expense.event_date)}</small>
                        </div>
                    </td>
                    <td>${amount}</td>
                    <td><span class="status ${statusClass}">${statusText}</span></td>
                    <td>
                        ${expense.proof_of_payment ? 
                            `<span class="status view-receipt" data-expense-id="${expense.id}">View Receipt</span>` : 
                            '<span class="status status-pending">No Receipt</span>'
                        }
                    </td>
                </tr>
            `;
        }).join('');
    }

    displayCoordinatorsFee() {
        const coordinatorsTbody = document.querySelector('.budget-container:last-child tbody');
        if (!coordinatorsTbody) return;

        const filteredExpenses = this.getFilteredExpenses();
        
        if (filteredExpenses.length === 0) {
            coordinatorsTbody.innerHTML = '<tr><td colspan="5" class="no-data">No coordinator fees to display</td></tr>';
            return;
        }

        // Group expenses by event to calculate coordinator fees
        const eventsMap = new Map();
        filteredExpenses.forEach(expense => {
            if (!eventsMap.has(expense.event_plan_id)) {
                eventsMap.set(expense.event_plan_id, {
                    client_name: expense.client_name,
                    event_type: expense.event_type,
                    event_date: expense.event_date,
                    total_expenses: 0
                });
            }
            const event = eventsMap.get(expense.event_plan_id);
            event.total_expenses += parseFloat(expense.amount || 0);
        });

        // Calculate coordinator fee (20% of total expenses)
        coordinatorsTbody.innerHTML = Array.from(eventsMap.values()).map(event => {
            const coordinatorFee = event.total_expenses * 0.20;
            const formattedFee = this.formatCurrency(coordinatorFee);
            
            return `
                <tr>
                    <td>
                        <div class="event-info">
                            <strong>${event.event_type}</strong>
                            <small>${event.client_name}</small>
                        </div>
                    </td>
                    <td>${formattedFee}</td>
                    <td>${this.formatDate(event.event_date)}</td>
                    <td><span class="status status-pending">Pending</span></td>
                    <td><span class="status view-receipt">View Receipt</span></td>
                </tr>
            `;
        }).join('');
    }

    setupEventListeners() {
        // Handle receipt viewing
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('view-receipt')) {
                const expenseId = e.target.dataset.expenseId;
                this.viewReceipt(expenseId);
            }
        });
    }

    viewReceipt(expenseId) {
        const expense = this.expenses.find(e => e.id == expenseId);
        if (expense && expense.proof_of_payment) {
            const modal = document.getElementById("payment-modal");
            if (modal) {
                // You would typically set the receipt image here
                console.log(`Viewing receipt for expense ${expenseId}: ${expense.proof_of_payment}`);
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