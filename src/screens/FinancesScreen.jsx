import { useState, useReducer, useCallback } from "react";
import { StyleSheet, FlatList, View, Text, RefreshControl } from "react-native";

import { useFocusEffect } from "@react-navigation/native";

import { useThemeContext } from "../contexts/theme/ThemeContext";
import { listReducer, initialListState } from "../reducers/listReducer";
import { transactionApi } from "../api";
import { paymentFilterLabels } from "../utils/formatUtils";
import { selectionHaptic } from "../utils/haptics";

import TransactionItem from "../components/TransactionItem";
import TypeSelector from "../components/TypeSelector";
import LoadingView from "../components/LoadingView";
import ErrorView from "../components/ErrorView";

export default function FinancesScreen() {
  const { colors } = useThemeContext();
  const styles = createStyles(colors);

  const [state, dispatch] = useReducer(listReducer, initialListState);
  const { items: transactions, isLoading, isRefreshing, error } = state;
  const [filter, setFilter] = useState("all");

  const loadTransactions = async () => {
    try {
      const data = await transactionApi.getAll();
      dispatch({ type: "FETCH_SUCCESS", payload: data });
    } catch (err) {
      dispatch({
        type: "FETCH_ERROR",
        payload: "Неуспешно зареждане на записите. Проверете интернета.",
      });
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadTransactions();
    }, []),
  );

  const refreshHandler = async () => {
    dispatch({ type: "REFRESH_START" });
    await loadTransactions();
  };

  const retryHandler = async () => {
    dispatch({ type: "FETCH_START" });
    await loadTransactions();
  };

  const filterChangeHandler = (newFilter) => {
    selectionHaptic();
    setFilter(newFilter);
  };

  const filteredTransactions = transactions.filter((transaction) => {
    if (filter === "paid") {
      return transaction.isPaid;
    }

    if (filter === "pending") {
      return !transaction.isPaid;
    }

    return true;
  });

  if (isLoading) {
    return <LoadingView />;
  }

  if (error && transactions.length === 0) {
    return <ErrorView message={error} onRetry={retryHandler} />;
  }

  return (
    <FlatList
      data={filteredTransactions}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => <TransactionItem {...item} />}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={isRefreshing}
          onRefresh={refreshHandler}
          colors={[colors.primary]}
          tintColor={colors.primary}
        />
      }
      ListHeaderComponent={
        transactions.length > 0 ? (
          <View style={styles.header}>
            <TypeSelector
              value={filter}
              onChange={filterChangeHandler}
              labels={paymentFilterLabels}
            />
            <Text style={styles.subtitle}>
              {filteredTransactions.length}{" "}
              {filteredTransactions.length === 1 ? "запис" : "записа"}
            </Text>
          </View>
        ) : null
      }
      ListEmptyComponent={
        transactions.length > 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyText}>Няма записи в този филтър.</Text>
          </View>
        ) : (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>Още няма записи</Text>
            <Text style={styles.emptyText}>
              Натисни „+“ горе вдясно, за да добавиш първия.
            </Text>
          </View>
        )
      }
    />
  );
}

function createStyles(colors) {
  return StyleSheet.create({
    content: {
      flexGrow: 1,
      padding: 16,
      gap: 10,
    },
    header: {
      gap: 10,
    },
    subtitle: {
      color: colors.textMuted,
      fontSize: 14,
      marginBottom: 4,
    },
    empty: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      paddingHorizontal: 24,
    },
    emptyTitle: {
      color: colors.text,
      fontSize: 17,
      fontWeight: "bold",
    },
    emptyText: {
      color: colors.textMuted,
      fontSize: 14,
      textAlign: "center",
    },
  });
}
