import { createContext, useContext } from "react";
import {QueryClient, QueryClientProvider} from "@tanstack/react-query"

export const queryClient = new QueryClient({
    defaultOptions:{
        queries: {
            staleTime: 1000 * 60 * 5,
            retry: 1,
            refetchOnWindowFocus: false,
        },
        mutations: {
            retry: 0,
        },
    }
})

export default function QueryProvider({children}){
    return(
        <QueryClientProvider client={queryClient}>
            {children}
        </QueryClientProvider>

    )

}