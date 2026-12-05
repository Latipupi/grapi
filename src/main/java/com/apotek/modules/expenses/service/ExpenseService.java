package com.apotek.modules.expenses.service;
import com.apotek.modules.expenses.model.*;
import com.apotek.modules.expenses.repository.*;

import com.apotek.modules.masterdata.model.Branch;
import com.apotek.modules.masterdata.repository.BranchRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

@Service
@RequiredArgsConstructor
public class ExpenseService {

    private final ExpenseRepository expenseRepository;
    private final BranchRepository branchRepository;

    public List<Expense> getExpensesByBranch(Long branchId) {
        return expenseRepository.findByBranchIdOrderByExpenseDateDesc(branchId);
    }

    public List<Expense> getExpensesByBranchAndDateRange(Long branchId, LocalDate startDate, LocalDate endDate) {
        return expenseRepository.findByBranchIdAndDateRange(branchId, startDate, endDate);
    }

    @Transactional
    public Expense createExpense(Expense expense) {
        Branch branch = branchRepository.findById(expense.getBranch().getId())
                .orElseThrow(() -> new RuntimeException("Branch not found"));
        expense.setBranch(branch);
        return expenseRepository.save(expense);
    }

    @Transactional
    public void deleteExpense(Long id) {
        Expense expense = expenseRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Data pengeluaran tidak ditemukan"));
        expenseRepository.delete(expense);
    }
}
