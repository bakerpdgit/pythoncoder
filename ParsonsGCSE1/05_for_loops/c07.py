table = int(input("Which times table? "))
# start
for number in range(1, 13):
    answer = number * table
    print("{:>2} x {} = {:>3}".format(number, table, answer))
for number in range(12): #distractor
    print("{:<2} x {} = {:<3}".format(number, table, answer)) #distractor
# end
