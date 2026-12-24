package com.portal.attendance;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.notNullValue;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class AttendanceControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    @DisplayName("Returns paged 50,000-record dataset with measured seedMs and queryMs timings")
    void returnsPagedFiftyThousandDatasetWithTimings() throws Exception {
        mockMvc.perform(get("/api/v1/attendance")
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(jsonPath("$.items", hasSize(25)))
                .andExpect(jsonPath("$.pagination.datasetSize", is(50000)))
                .andExpect(jsonPath("$.pagination.totalMatches", is(50000)))
                .andExpect(jsonPath("$.pagination.page", is(1)))
                .andExpect(jsonPath("$.pagination.pageSize", is(25)))
                .andExpect(jsonPath("$.pagination.totalPages", is(2000)))
                .andExpect(jsonPath("$.pagination.hasNext", is(true)))
                .andExpect(jsonPath("$.pagination.hasPrevious", is(false)))
                .andExpect(jsonPath("$.timings.seedMs", greaterThanOrEqualTo(0.0)))
                .andExpect(jsonPath("$.timings.queryMs", greaterThanOrEqualTo(0.0)))
                .andExpect(jsonPath("$.timings.seedBudgetMs", is(2500.0)))
                .andExpect(jsonPath("$.timings.queryBudgetMs", is(100.0)))
                .andExpect(jsonPath("$.timings.seedWithinBudget", notNullValue()))
                .andExpect(jsonPath("$.timings.queryWithinBudget", notNullValue()))
                .andExpect(jsonPath("$.items[0].searchIndex").doesNotExist());
    }

    @Test
    @DisplayName("Filters by department, status, and minPct while sorting descending by attendancePct")
    void filtersAndSortsUsingIndexedStore() throws Exception {
        mockMvc.perform(get("/api/v1/attendance")
                        .param("department", "Computer Science")
                        .param("status", "PRESENT")
                        .param("minPct", "90")
                        .param("sortBy", "attendancePct")
                        .param("direction", "desc")
                        .param("pageSize", "10"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.filters.department", is("Computer Science")))
                .andExpect(jsonPath("$.filters.status", is("PRESENT")))
                .andExpect(jsonPath("$.filters.minPct", is(90.0)))
                .andExpect(jsonPath("$.filters.sortBy", is("attendancePct")))
                .andExpect(jsonPath("$.filters.direction", is("desc")))
                .andExpect(jsonPath("$.items[*].department", everyItem(is("Computer Science"))))
                .andExpect(jsonPath("$.items[*].status", everyItem(is("PRESENT"))))
                .andExpect(jsonPath("$.items[*].attendancePct", everyItem(greaterThanOrEqualTo(90.0))));
    }

    @Test
    @DisplayName("Strips control characters from free-text query parameter q safely")
    void stripsControlCharactersFromSearchQuery() throws Exception {
        mockMvc.perform(get("/api/v1/attendance")
                        .param("q", "\u0000\r\nAda\tLovelace\u0007")
                        .param("pageSize", "10"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.filters.q", is("Ada Lovelace")))
                .andExpect(jsonPath("$.items[*].studentName", everyItem(is("Ada Lovelace"))));
    }

    @Test
    @DisplayName("Enforces pagination bounds on page and pageSize with structured 400 error responses")
    void rejectsOutOfBoundsPagination() throws Exception {
        mockMvc.perform(get("/api/v1/attendance")
                        .param("page", "0"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status", is(400)))
                .andExpect(jsonPath("$.error", is("Bad Request")))
                .andExpect(jsonPath("$.code", notNullValue()))
                .andExpect(jsonPath("$.path", is("/api/v1/attendance")))
                .andExpect(jsonPath("$.violations[0].field", is("page")));

        mockMvc.perform(get("/api/v1/attendance")
                        .param("pageSize", "201"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status", is(400)))
                .andExpect(jsonPath("$.code", is("INVALID_QUERY_PARAMETER")))
                .andExpect(jsonPath("$.violations[0].field", is("pageSize")))
                .andExpect(jsonPath("$.violations[0].reason", containsString("200")));

        mockMvc.perform(get("/api/v1/attendance")
                        .param("pageSize", "0"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status", is(400)))
                .andExpect(jsonPath("$.violations[0].field", is("pageSize")));
    }

    @Test
    @DisplayName("Returns empty page safely when page exceeds totalPages")
    void handlesOutOfRangePageGracefully() throws Exception {
        mockMvc.perform(get("/api/v1/attendance")
                        .param("page", "5000")
                        .param("pageSize", "25"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items", hasSize(0)))
                .andExpect(jsonPath("$.pagination.totalMatches", is(50000)))
                .andExpect(jsonPath("$.pagination.totalPages", is(2000)))
                .andExpect(jsonPath("$.pagination.hasNext", is(false)))
                .andExpect(jsonPath("$.pagination.hasPrevious", is(true)));
    }

    @Test
    @DisplayName("Rejects invalid minPct, overlong q, unsupported status, sortBy, direction, and type mismatches")
    void rejectsInvalidQueryParameters() throws Exception {
        String overlongQuery = "a".repeat(121);

        mockMvc.perform(get("/api/v1/attendance").param("q", overlongQuery))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status", is(400)))
                .andExpect(jsonPath("$.violations[0].field", is("q")));

        mockMvc.perform(get("/api/v1/attendance").param("minPct", "105"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status", is(400)))
                .andExpect(jsonPath("$.violations[0].field", is("minPct")));

        mockMvc.perform(get("/api/v1/attendance").param("minPct", "-5"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status", is(400)))
                .andExpect(jsonPath("$.violations[0].field", is("minPct")));

        mockMvc.perform(get("/api/v1/attendance").param("status", "UNKNOWN"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status", is(400)))
                .andExpect(jsonPath("$.violations[0].field", is("status")));

        mockMvc.perform(get("/api/v1/attendance").param("sortBy", "dropTable"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status", is(400)))
                .andExpect(jsonPath("$.violations[0].field", is("sortBy")));

        mockMvc.perform(get("/api/v1/attendance").param("direction", "sideways"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status", is(400)))
                .andExpect(jsonPath("$.violations[0].field", is("direction")));

        mockMvc.perform(get("/api/v1/attendance").param("page", "abc"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status", is(400)))
                .andExpect(jsonPath("$.code", is("TYPE_MISMATCH")))
                .andExpect(jsonPath("$.violations[0].field", is("page")));

        mockMvc.perform(get("/api/v1/attendance").param("department", "Nonexistent Lab"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status", is(400)))
                .andExpect(jsonPath("$.violations[0].field", is("department")));
    }

    @Test
    @DisplayName("Applies explicit CORS headers on allowed origins and blocks disallowed origins")
    void enforcesExplicitCorsMappings() throws Exception {
        mockMvc.perform(options("/api/v1/attendance")
                        .header(HttpHeaders.ORIGIN, "http://localhost:3000")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "GET"))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, "http://localhost:3000"))
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, not("*")))
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_METHODS, containsString("GET")))
                .andExpect(header().doesNotExist(HttpHeaders.ACCESS_CONTROL_ALLOW_CREDENTIALS));

        mockMvc.perform(options("/api/v1/attendance")
                        .header(HttpHeaders.ORIGIN, "https://untrusted.example")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "GET"))
                .andExpect(status().isForbidden())
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, nullValue()));
    }

    @Test
    @DisplayName("Exposes metadata endpoint with configured bounds and dataset size")
    void exposesMetadataEndpoint() throws Exception {
        mockMvc.perform(get("/api/v1/attendance/meta"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.datasetSize", is(50000)))
                .andExpect(jsonPath("$.defaultPageSize", is(25)))
                .andExpect(jsonPath("$.maxPageSize", is(200)))
                .andExpect(jsonPath("$.maxQueryLength", is(120)))
                .andExpect(jsonPath("$.departments", hasSize(8)))
                .andExpect(jsonPath("$.statuses", hasSize(4)));
    }
}
