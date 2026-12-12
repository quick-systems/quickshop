"use client";

import { Suspense } from "react";
import { useParams, useSearchParams } from "next/navigation";
import ProductForm from "@/components/dash/ProductForm";

function NewProductForm() {
    const { id } = useParams();
    const from = useSearchParams().get("from");
    return <ProductForm key={from || "new"} shopId={id} copyFrom={from || null} />;
}

export default function NewProduct() {
    return (
        <Suspense fallback={null}>
            <NewProductForm />
        </Suspense>
    );
}
