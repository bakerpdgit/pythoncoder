import math
SEATS = 16
COST = 95
people = int(input("How many people are going? "))
# start
buses = math.ceil(people / SEATS)
empty = buses * SEATS - people
buses = math.floor(people / SEATS) + 1 #distractor
# end
print(str(buses) + " minibuses cost £" + str(buses * COST))
print(str(empty) + " empty seats")
