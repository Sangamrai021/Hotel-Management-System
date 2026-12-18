import { useState } from "react";
import { DEFAULT_PAGE } from "../config/constants";

export const useScopedPage = (scopeKey) => {
    const key = JSON.stringify(scopeKey);
    const [pageState, setPageState] = useState({ scopeKey: key, page: DEFAULT_PAGE });
    const currentPage = pageState.scopeKey === key ? pageState.page : DEFAULT_PAGE;
    const setCurrentPage = (page) => setPageState({ scopeKey: key, page });
    return [currentPage, setCurrentPage];
};
