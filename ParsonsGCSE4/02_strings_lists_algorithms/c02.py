# Seating plan
seats = [[1, 1, 1, 1], [1, 0, 1, 0], [0, 0, 1, 1]]
# Count the free seats
free = 0
# start
for row in seats:
    for seat in row:
        if seat == 0:
            free = free + 1
print(str(free) + " seats are free")
for seat in seats: #distractor
# end
# Find the first free seat
found = False
row = 0
# start
while row < len(seats) and not found:
    seat = 0
    while seat < len(seats[row]) and not found:
        if seats[row][seat] == 0:
            found = True
        else:
            seat = seat + 1
    if not found:
        row = row + 1
        if seats[seat][row] == 0: #distractor
# end
if found:
    print("First free seat: " + chr(ord("A") + row) + str(seat + 1))
