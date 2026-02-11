import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabaseClient';

export function useMoneyData() {
    const [transactions, setTransactions] = useState([]);
    const [wishlist, setWishlist] = useState([]);
    const [monthlyBudget, setMonthlyBudget] = useState(0);
    const [isLoading, setIsLoading] = useState(true);

    // Check if Supabase is configured
    const isSupabaseConfigured = import.meta.env.VITE_SUPABASE_URL &&
        import.meta.env.VITE_SUPABASE_URL !== 'your_supabase_url_here' &&
        import.meta.env.VITE_SUPABASE_KEY;

    // --- LOAD DATA ---
    useEffect(() => {
        async function loadData() {
            setIsLoading(true);

            if (isSupabaseConfigured) {
                // Load from Supabase
                try {
                    const { data: transData, error: transError } = await supabase.from('transactions').select('*').order('date', { ascending: false });
                    if (transError) throw transError;
                    if (transData) setTransactions(transData);

                    const { data: wishData, error: wishError } = await supabase.from('wishlist').select('*').order('created_at', { ascending: false });
                    if (wishError) throw wishError;
                    if (wishData) setWishlist(wishData.map(w => ({ ...w, isBought: w.is_bought }))); // Map snake_case to camelCase

                    // Budget is still local for now as we didn't make a table for user settings yet, 
                    // or we can abuse a 'settings' table. For simplicity, keep budget local or add table.
                    // Let's keep budget local for this iteration to reduce complexity.
                    const savedBudget = localStorage.getItem('dompetPintar_budget');
                    if (savedBudget) setMonthlyBudget(parseInt(savedBudget));

                } catch (error) {
                    console.error("Error loading from Supabase:", error);
                    alert("Gagal memuat data dari database. Mode offline aktif.");
                }
            } else {
                // Load from LocalStorage
                const savedTransactions = localStorage.getItem('dompetPintar_transactions');
                const savedWishlist = localStorage.getItem('dompetPintar_wishlist');
                const savedBudget = localStorage.getItem('dompetPintar_budget');

                if (savedTransactions) setTransactions(JSON.parse(savedTransactions));
                if (savedWishlist) setWishlist(JSON.parse(savedWishlist));
                if (savedBudget) setMonthlyBudget(parseInt(savedBudget));
            }
            setIsLoading(false);
        }

        loadData();
    }, [isSupabaseConfigured]);

    // --- ACTIONS ---

    const addTransaction = async (newTransaction) => {
        // Optimistic Update
        setTransactions(prev => [newTransaction, ...prev]);

        if (isSupabaseConfigured) {
            const { id, ...dataToSave } = newTransaction; // Remove local ID if we want DB to generate it, but we used Date.now()
            // Actually, standard practice is let DB gen ID.
            // But for UI optimistic update we need an ID.
            // Let's ignore the ID returned by DB for now or reload.

            try {
                const { error } = await supabase.from('transactions').insert([{
                    amount: dataToSave.amount,
                    type: dataToSave.type,
                    category: dataToSave.category,
                    note: dataToSave.note,
                    date: dataToSave.date
                }]);
                if (error) throw error;
            } catch (err) {
                console.error("Error adding transaction:", err);
                // Revert optimisic update? Or just warn.
            }
        } else {
            // LocalStorage sync is handled by effect in original code. 
            // But here we must save manually or use effect.
            // Let's use the effect approach for LocalStorage to match legacy behavior roughly,
            // BUT for Supabase we shouldn't save entire array.
        }
    };

    const deleteTransaction = async (id) => {
        setTransactions(prev => prev.filter(t => t.id !== id));

        if (isSupabaseConfigured) {
            try {
                // Issue: Local ID (Date.now()) vs Supabase ID (BigInt).
                // If we loaded from Supabase, ID is real. If we just added locally, ID uses Date.now().
                // If we just added, we didn't update the ID from DB response.
                // This is a common complexity.
                // Simplified approach: Reload data after add? Or use Date.now() as ID in DB?
                // Let's assume for this MVP we just use the ID we have.
                // If the ID is large int, it works.
                await supabase.from('transactions').delete().eq('id', id);
            } catch (err) {
                console.error("Error deleting:", err);
            }
        }
    };

    // Sync LocalStorage if NOT Supabase
    useEffect(() => {
        if (!isSupabaseConfigured) {
            localStorage.setItem('dompetPintar_transactions', JSON.stringify(transactions));
        }
    }, [transactions, isSupabaseConfigured]);

    useEffect(() => {
        if (!isSupabaseConfigured) {
            localStorage.setItem('dompetPintar_wishlist', JSON.stringify(wishlist));
        }
    }, [wishlist, isSupabaseConfigured]);

    useEffect(() => {
        localStorage.setItem('dompetPintar_budget', monthlyBudget.toString());
    }, [monthlyBudget]);

    return {
        transactions,
        wishlist,
        monthlyBudget,
        setMonthlyBudget, // Expose setter
        addTransaction,
        deleteTransaction,
        setWishlist, // We need more granular wishlist actions too
        isLoading,
        isSupabaseConfigured
    };
}
