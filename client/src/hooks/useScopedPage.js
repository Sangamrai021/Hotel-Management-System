import { useState } from "react";
import { DEFAULT_PAGE } from "../config/constants";

export const useScopedPage = (scopeKey) => {
    const [pageState, setPageState] = useState({ scopeKey, page: DEFAULT_PAGE });
    const currentPage = pageState.scopeKey === scopeKey ? pageState.page : DEFAULT_PAGE;
    const setCurrentPage = (page) => setPageState({ scopeKey, page });
    return [currentPage, setCurrentPage];
};
