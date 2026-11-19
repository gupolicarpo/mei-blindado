package com.meiblinado.app;

import android.content.Intent;
import android.net.Uri;
import androidx.annotation.NonNull;
import com.android.billingclient.api.AcknowledgePurchaseParams;
import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.PurchasesResponseListener;
import com.android.billingclient.api.PurchasesUpdatedListener;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryPurchasesParams;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@CapacitorPlugin(name = "PlayBilling")
public class PlayBillingPlugin extends Plugin implements PurchasesUpdatedListener {

    private BillingClient billingClient;
    private final Map<String, ProductDetails> productDetailsCache = new HashMap<>();
    private PluginCall pendingPurchaseCall;

    @Override
    public void load() {
        billingClient =
            BillingClient
                .newBuilder(getContext())
                .setListener(this)
                .enablePendingPurchases(
                    PendingPurchasesParams.newBuilder().enablePrepaidPlans().build()
                )
                .enableAutoServiceReconnection()
                .build();

        startBillingConnection(null);
    }

    @PluginMethod
    public void isAvailable(PluginCall call) {
        startBillingConnection(
            result -> {
                JSObject response = new JSObject();
                response.put("available", isOk(result));
                response.put("responseCode", result.getResponseCode());
                response.put("debugMessage", result.getDebugMessage());
                call.resolve(response);
            }
        );
    }

    @PluginMethod
    public void getProducts(PluginCall call) {
        List<String> productIds = toStringList(call.getArray("productIds"));

        if (productIds.isEmpty()) {
            call.reject("Nenhum productId informado.");
            return;
        }

        startBillingConnection(
            result -> {
                if (!isOk(result)) {
                    rejectWithBillingResult(call, "Nao foi possivel conectar ao Google Play Billing.", result);
                    return;
                }

                queryProductDetails(
                    productIds,
                    (queryResult, productDetailsList) -> {
                        if (!isOk(queryResult)) {
                            rejectWithBillingResult(
                                call,
                                "Nao foi possivel carregar os detalhes da assinatura.",
                                queryResult
                            );
                            return;
                        }

                        JSArray products = new JSArray();
                        for (ProductDetails details : productDetailsList) {
                            cacheProductDetails(details);
                            products.put(mapProductDetails(details));
                        }

                        JSObject response = new JSObject();
                        response.put("products", products);
                        call.resolve(response);
                    }
                );
            }
        );
    }

    @PluginMethod
    public void purchaseSubscription(PluginCall call) {
        String productId = call.getString("productId");
        String offerToken = call.getString("offerToken");

        if (productId == null || productId.trim().isEmpty()) {
            call.reject("productId obrigatorio.");
            return;
        }

        startBillingConnection(
            result -> {
                if (!isOk(result)) {
                    rejectWithBillingResult(call, "Google Play Billing indisponivel.", result);
                    return;
                }

                ProductDetails cachedDetails = productDetailsCache.get(productId);
                if (cachedDetails != null) {
                    launchPurchaseFlow(call, cachedDetails, offerToken);
                    return;
                }

                List<String> productIds = new ArrayList<>();
                productIds.add(productId);

                queryProductDetails(
                    productIds,
                    (queryResult, productDetailsList) -> {
                        if (!isOk(queryResult)) {
                            rejectWithBillingResult(
                                call,
                                "Nao foi possivel carregar a assinatura para compra.",
                                queryResult
                            );
                            return;
                        }

                        if (productDetailsList.isEmpty()) {
                            call.reject("Assinatura nao encontrada no Google Play Console.");
                            return;
                        }

                        ProductDetails details = productDetailsList.get(0);
                        cacheProductDetails(details);
                        launchPurchaseFlow(call, details, offerToken);
                    }
                );
            }
        );
    }

    @PluginMethod
    public void getActiveSubscriptions(PluginCall call) {
        queryActiveSubscriptions(call, false);
    }

    @PluginMethod
    public void restorePurchases(PluginCall call) {
        queryActiveSubscriptions(call, true);
    }

    @PluginMethod
    public void openManageSubscriptions(PluginCall call) {
        String packageName = getContext().getPackageName();
        Uri uri = Uri.parse("https://play.google.com/store/account/subscriptions?package=" + packageName);
        Intent intent = new Intent(Intent.ACTION_VIEW, uri);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getActivity().startActivity(intent);
        call.resolve();
    }

    @Override
    public void onPurchasesUpdated(BillingResult billingResult, List<Purchase> purchases) {
        if (pendingPurchaseCall == null) {
            return;
        }

        PluginCall call = pendingPurchaseCall;

        if (billingResult.getResponseCode() == BillingClient.BillingResponseCode.USER_CANCELED) {
            pendingPurchaseCall = null;
            call.setKeepAlive(false);
            getBridge().releaseCall(call);
            call.reject("Compra cancelada pelo usuario.", "USER_CANCELED");
            return;
        }

        if (!isOk(billingResult) || purchases == null || purchases.isEmpty()) {
            pendingPurchaseCall = null;
            call.setKeepAlive(false);
            getBridge().releaseCall(call);
            rejectWithBillingResult(call, "Nao foi possivel concluir a assinatura.", billingResult);
            return;
        }

        Purchase purchase = purchases.get(0);

        if (purchase.getPurchaseState() == Purchase.PurchaseState.PENDING) {
            pendingPurchaseCall = null;
            call.setKeepAlive(false);
            getBridge().releaseCall(call);
            JSObject response = new JSObject();
            response.put("purchase", mapPurchase(purchase));
            response.put("pending", true);
            call.resolve(response);
            return;
        }

        acknowledgeIfNeeded(
            purchase,
            new PurchaseReadyCallback() {
                @Override
                public void onReady(Purchase acknowledgedPurchase) {
                    pendingPurchaseCall = null;
                    call.setKeepAlive(false);
                    getBridge().releaseCall(call);
                    JSObject response = new JSObject();
                    response.put("purchase", mapPurchase(acknowledgedPurchase));
                    call.resolve(response);
                }

                @Override
                public void onError(String message, BillingResult result) {
                    pendingPurchaseCall = null;
                    call.setKeepAlive(false);
                    getBridge().releaseCall(call);
                    rejectWithBillingResult(call, message, result);
                }
            }
        );
    }

    private void queryActiveSubscriptions(PluginCall call, boolean restoreMode) {
        List<String> requestedProductIds = toStringList(call.getArray("productIds"));

        startBillingConnection(
            result -> {
                if (!isOk(result)) {
                    rejectWithBillingResult(call, "Google Play Billing indisponivel.", result);
                    return;
                }

                QueryPurchasesParams params =
                    QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.SUBS).build();

                billingClient.queryPurchasesAsync(
                    params,
                    new PurchasesResponseListener() {
                        @Override
                        public void onQueryPurchasesResponse(BillingResult queryResult, List<Purchase> purchases) {
                            if (!isOk(queryResult)) {
                                rejectWithBillingResult(
                                    call,
                                    restoreMode
                                        ? "Nao foi possivel restaurar a assinatura."
                                        : "Nao foi possivel consultar as assinaturas ativas.",
                                    queryResult
                                );
                                return;
                            }

                            JSArray purchaseItems = new JSArray();
                            for (Purchase purchase : purchases) {
                                if (
                                    requestedProductIds.isEmpty() ||
                                    hasAnyProduct(requestedProductIds, purchase.getProducts())
                                ) {
                                    purchaseItems.put(mapPurchase(purchase));
                                }
                            }

                            JSObject response = new JSObject();
                            response.put("purchases", purchaseItems);
                            call.resolve(response);
                        }
                    }
                );
            }
        );
    }

    private void launchPurchaseFlow(PluginCall call, ProductDetails details, String preferredOfferToken) {
        String offerToken = resolveOfferToken(details, preferredOfferToken);

        if (offerToken == null || offerToken.isEmpty()) {
            call.reject("Nenhuma oferta de assinatura ativa foi encontrada para este produto.");
            return;
        }

        BillingFlowParams.ProductDetailsParams productParams =
            BillingFlowParams.ProductDetailsParams
                .newBuilder()
                .setProductDetails(details)
                .setOfferToken(offerToken)
                .build();

        List<BillingFlowParams.ProductDetailsParams> items = new ArrayList<>();
        items.add(productParams);

        BillingFlowParams flowParams =
            BillingFlowParams.newBuilder().setProductDetailsParamsList(items).build();

        pendingPurchaseCall = call;
        call.setKeepAlive(true);
        getBridge().saveCall(call);

        BillingResult result = billingClient.launchBillingFlow(getActivity(), flowParams);
        if (!isOk(result)) {
            pendingPurchaseCall = null;
            call.setKeepAlive(false);
            getBridge().releaseCall(call);
            rejectWithBillingResult(call, "Nao foi possivel abrir o checkout do Google Play.", result);
        }
    }

    private void startBillingConnection(BillingReadyCallback callback) {
        if (billingClient == null) {
            if (callback != null) {
                callback.onResult(
                    BillingResult
                        .newBuilder()
                        .setResponseCode(BillingClient.BillingResponseCode.ERROR)
                        .setDebugMessage("BillingClient nao inicializado.")
                        .build()
                );
            }
            return;
        }

        if (billingClient.isReady()) {
            if (callback != null) {
                callback.onResult(
                    BillingResult
                        .newBuilder()
                        .setResponseCode(BillingClient.BillingResponseCode.OK)
                        .setDebugMessage("Billing pronto.")
                        .build()
                );
            }
            return;
        }

        billingClient.startConnection(
            new BillingClientStateListener() {
                @Override
                public void onBillingSetupFinished(@NonNull BillingResult billingResult) {
                    if (callback != null) {
                        callback.onResult(billingResult);
                    }
                }

                @Override
                public void onBillingServiceDisconnected() {}
            }
        );
    }

    private void queryProductDetails(List<String> productIds, ProductDetailsCallback callback) {
        List<QueryProductDetailsParams.Product> products = new ArrayList<>();
        for (String productId : productIds) {
            products.add(
                QueryProductDetailsParams.Product
                    .newBuilder()
                    .setProductId(productId)
                    .setProductType(BillingClient.ProductType.SUBS)
                    .build()
            );
        }

        QueryProductDetailsParams params =
            QueryProductDetailsParams.newBuilder().setProductList(products).build();

        billingClient.queryProductDetailsAsync(
            params,
            (result, queryProductDetailsResult) ->
                callback.onResult(result, queryProductDetailsResult.getProductDetailsList())
        );
    }

    private void acknowledgeIfNeeded(Purchase purchase, PurchaseReadyCallback callback) {
        if (purchase.isAcknowledged()) {
            callback.onReady(purchase);
            return;
        }

        AcknowledgePurchaseParams params =
            AcknowledgePurchaseParams.newBuilder().setPurchaseToken(purchase.getPurchaseToken()).build();

        billingClient.acknowledgePurchase(
            params,
            result -> {
                if (!isOk(result)) {
                    callback.onError("Nao foi possivel confirmar a assinatura.", result);
                    return;
                }
                callback.onReady(purchase);
            }
        );
    }

    private void cacheProductDetails(ProductDetails details) {
        productDetailsCache.put(details.getProductId(), details);
    }

    private boolean isOk(BillingResult result) {
        return result != null && result.getResponseCode() == BillingClient.BillingResponseCode.OK;
    }

    private void rejectWithBillingResult(PluginCall call, String message, BillingResult result) {
        JSObject data = new JSObject();
        data.put("responseCode", result != null ? result.getResponseCode() : BillingClient.BillingResponseCode.ERROR);
        data.put("debugMessage", result != null ? result.getDebugMessage() : null);
        call.reject(message, "BILLING_ERROR", data);
    }

    private JSObject mapProductDetails(ProductDetails details) {
        JSObject item = new JSObject();
        item.put("productId", details.getProductId());
        item.put("title", details.getTitle());
        item.put("description", details.getDescription());

        JSArray offers = new JSArray();
        List<ProductDetails.SubscriptionOfferDetails> subscriptionOffers = details.getSubscriptionOfferDetails();

        if (subscriptionOffers != null) {
            for (ProductDetails.SubscriptionOfferDetails offer : subscriptionOffers) {
                JSObject offerObject = new JSObject();
                offerObject.put("basePlanId", offer.getBasePlanId());
                offerObject.put("offerId", offer.getOfferId());
                offerObject.put("offerToken", offer.getOfferToken());

                ProductDetails.PricingPhase firstPhase = null;
                List<ProductDetails.PricingPhase> phases = offer.getPricingPhases().getPricingPhaseList();
                if (phases != null && !phases.isEmpty()) {
                    firstPhase = phases.get(0);
                }

                if (firstPhase != null) {
                    offerObject.put("formattedPrice", firstPhase.getFormattedPrice());
                    offerObject.put("priceAmountMicros", firstPhase.getPriceAmountMicros());
                    offerObject.put("priceCurrencyCode", firstPhase.getPriceCurrencyCode());
                    offerObject.put("billingPeriod", firstPhase.getBillingPeriod());
                    offerObject.put("recurrenceMode", firstPhase.getRecurrenceMode());
                }

                offers.put(offerObject);
            }
        }

        item.put("offers", offers);
        item.put("defaultOfferToken", resolveOfferToken(details, null));
        return item;
    }

    private JSObject mapPurchase(Purchase purchase) {
        JSObject item = new JSObject();
        item.put("orderId", purchase.getOrderId());
        item.put("packageName", purchase.getPackageName());
        item.put("purchaseToken", purchase.getPurchaseToken());
        item.put("purchaseTime", purchase.getPurchaseTime());
        item.put("purchaseState", purchaseStateToString(purchase.getPurchaseState()));
        item.put("acknowledged", purchase.isAcknowledged());
        item.put("autoRenewing", purchase.isAutoRenewing());
        item.put("products", new JSArray(purchase.getProducts()));
        return item;
    }

    private String resolveOfferToken(ProductDetails details, String preferredOfferToken) {
        List<ProductDetails.SubscriptionOfferDetails> offers = details.getSubscriptionOfferDetails();
        if (offers == null || offers.isEmpty()) {
            return null;
        }

        if (preferredOfferToken != null) {
            for (ProductDetails.SubscriptionOfferDetails offer : offers) {
                if (preferredOfferToken.equals(offer.getOfferToken())) {
                    return offer.getOfferToken();
                }
            }
        }

        return offers.get(0).getOfferToken();
    }

    private boolean hasAnyProduct(List<String> requestedProductIds, List<String> purchaseProducts) {
        for (String purchaseProduct : purchaseProducts) {
            if (requestedProductIds.contains(purchaseProduct)) {
                return true;
            }
        }
        return false;
    }

    private List<String> toStringList(JSArray array) {
        List<String> values = new ArrayList<>();
        if (array == null) {
            return values;
        }

        for (int index = 0; index < array.length(); index++) {
            String value = array.optString(index, null);
            if (value != null && !value.trim().isEmpty()) {
                values.add(value);
            }
        }

        return values;
    }

    private String purchaseStateToString(int purchaseState) {
        if (purchaseState == Purchase.PurchaseState.PURCHASED) {
            return "PURCHASED";
        }
        if (purchaseState == Purchase.PurchaseState.PENDING) {
            return "PENDING";
        }
        return "UNSPECIFIED";
    }

    interface BillingReadyCallback {
        void onResult(BillingResult result);
    }

    interface ProductDetailsCallback {
        void onResult(BillingResult result, List<ProductDetails> productDetailsList);
    }

    interface PurchaseReadyCallback {
        void onReady(Purchase purchase);

        void onError(String message, BillingResult result);
    }
}
